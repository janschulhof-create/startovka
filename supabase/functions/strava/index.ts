// Rundar – napojení na Stravu (Supabase Edge Function).
// Akce: authorize_url, exchange, sync, disconnect. Tokeny Stravy nikdy neopouštějí server.
// Potřebné secrets (Supabase → Edge Functions → Secrets): STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
const ALLOWED_REDIRECT = /^https:\/\/(www\.)?rundar\.run\/|^https:\/\/rundar-run\.vercel\.app\/|^https:\/\/rundar-test\.vercel\.app\/|^http:\/\/localhost(:\d+)?\//
const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun'])

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const CID = Deno.env.get('STRAVA_CLIENT_ID'), CSEC = Deno.env.get('STRAVA_CLIENT_SECRET')
    if (!CID || !CSEC) return json({ error: 'Strava zatím není nastavená (chybí STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET).' }, 503)
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    const { data: ud } = await admin.auth.getUser(jwt)
    const user = ud?.user
    if (!user) return json({ error: 'Nejsi přihlášený.' }, 401)
    const body = await req.json().catch(() => ({}))
    const action = body.action
    const v2 = Number(body.v || 1) >= 2 // nový web: jen běhy viditelné ostatním a vždy čerstvá kopie posledních 180 dní

    if (action === 'authorize_url') {
      if (!ALLOWED_REDIRECT.test(body.redirect_uri || '')) return json({ error: 'Neplatná návratová adresa.' }, 400)
      const u = new URL('https://www.strava.com/oauth/authorize')
      u.searchParams.set('client_id', CID); u.searchParams.set('redirect_uri', body.redirect_uri)
      u.searchParams.set('response_type', 'code'); u.searchParams.set('approval_prompt', 'auto')
      u.searchParams.set('scope', v2 ? 'read,activity:read' : 'read,activity:read_all'); u.searchParams.set('state', String(body.state || ''))
      return json({ url: u.toString() })
    }

    if (action === 'exchange') {
      const r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: CID, client_secret: CSEC, code: body.code, grant_type: 'authorization_code' }) })
      const t = await r.json()
      if (!r.ok || !t.access_token) return json({ error: 'Strava propojení odmítla: ' + (t.message || r.status) }, 400)
      if (!String(t.scope || body.scope || '').includes('activity:read')) return json({ error: 'Bez povolení „číst aktivity“ to nepůjde – zkus propojení znovu a nech zaškrtnuté čtení aktivit.' }, 400)
      const name = [t.athlete?.firstname, t.athlete?.lastname].filter(Boolean).join(' ')
      const { error } = await admin.from('strava_tokens').upsert({ user_id: user.id, athlete_id: t.athlete?.id || 0, athlete_name: name, access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at, scope: body.scope || t.scope || null })
      if (error) return json({ error: error.message }, 500)
      return json({ ok: true, athlete: name })
    }

    const { data: tok } = await admin.from('strava_tokens').select('*').eq('user_id', user.id).maybeSingle()
    if (!tok) return json({ error: 'Strava není propojená.' }, 400)

    if (action === 'disconnect') {
      await fetch('https://www.strava.com/oauth/deauthorize?access_token=' + encodeURIComponent(tok.access_token), { method: 'POST' }).catch(() => {})
      await admin.from('activities').delete().eq('user_id', user.id).eq('source', 'strava')
      await admin.from('strava_tokens').delete().eq('user_id', user.id)
      return json({ ok: true })
    }

    if (action === 'sync') {
      let access = tok.access_token
      if (tok.expires_at < Date.now() / 1000 + 300) {
        const r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: CID, client_secret: CSEC, grant_type: 'refresh_token', refresh_token: tok.refresh_token }) })
        const t = await r.json()
        if (!r.ok || !t.access_token) return json({ error: 'Platnost propojení vypršela – propoj Stravu znovu.' }, 401)
        access = t.access_token
        await admin.from('strava_tokens').update({ access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at }).eq('user_id', user.id)
      }
      // poprvé 180 dní zpět, potom jen od posledního běhu (s rezervou 3 dny kvůli úpravám)
      const { data: last } = await admin.from('activities').select('start_date_local').eq('user_id', user.id).order('start_date_local', { ascending: false }).limit(1)
      const after = !v2 && last && last[0] ? Math.floor(new Date(last[0].start_date_local + 'Z').getTime() / 1000) - 3 * 86400 : Math.floor(Date.now() / 1000) - 180 * 86400
      let page = 1, n = 0, full = false
      const keep = new Set<number>()
      while (page <= 6) {
        const r = await fetch(`https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=100&page=${page}`, { headers: { Authorization: 'Bearer ' + access } })
        if (r.status === 429) return json({ error: 'Strava teď omezuje počet dotazů – zkus to za 15 minut.', synced: n }, 429)
        if (!r.ok) return json({ error: 'Strava vrátila chybu ' + r.status, synced: n }, 502)
        const list = await r.json()
        if (!Array.isArray(list) || !list.length) { full = true; break }
        const rows = list.filter((a) => RUN_TYPES.has(a.sport_type || a.type) && !(v2 && (a.private || a.visibility === 'only_me'))).map((a) => ({
          user_id: user.id, id: a.id, source: 'strava', name: String(a.name || '').slice(0, 200), sport_type: a.sport_type || a.type,
          start_date_local: String(a.start_date_local || '').replace('Z', ''), distance: a.distance, moving_time: a.moving_time, elapsed_time: a.elapsed_time,
          elev_gain: a.total_elevation_gain, workout_type: a.workout_type ?? null,
        }))
        if (rows.length) { const { error } = await admin.from('activities').upsert(rows); if (error) return json({ error: error.message }, 500) }
        n += rows.length; rows.forEach((x) => keep.add(Number(x.id)))
        if (list.length < 100) { full = true; break }
        page++
      }
      // co Strava už nevrací (smazané, skryté, starší než 180 dní), nesmí zůstat ani u nás
      if (v2 && full) {
        const old: number[] = []
        for (let i = 0; ; i += 1000) {
          const { data, error } = await admin.from('activities').select('id').eq('user_id', user.id).eq('source', 'strava').order('id').range(i, i + 999)
          if (error) return json({ error: error.message }, 500)
          old.push(...(data || []).map((x) => Number(x.id)).filter((id) => !keep.has(id)))
          if (!data || data.length < 1000) break
        }
        for (let i = 0; i < old.length; i += 200) {
          const { error } = await admin.from('activities').delete().eq('user_id', user.id).eq('source', 'strava').in('id', old.slice(i, i + 200))
          if (error) return json({ error: error.message }, 500)
        }
      }
      await admin.from('strava_tokens').update({ last_sync: new Date().toISOString() }).eq('user_id', user.id)
      return json({ ok: true, synced: n })
    }
    return json({ error: 'Neznámá akce' }, 400)
  } catch (e) {
    return json({ error: String(e?.message || e) }, 500)
  }
})
