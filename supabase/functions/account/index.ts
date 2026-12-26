// Rundar – zrušení vlastního účtu (Supabase Edge Function). Maže jen účet přihlášeného uživatele.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    const { data: ud } = await admin.auth.getUser(jwt)
    const user = ud?.user
    if (!user) return json({ error: 'Nejsi přihlášený.' }, 401)
    const body = await req.json().catch(() => ({}))
    if (body.action !== 'delete' || body.confirm !== true) return json({ error: 'Neznámá akce' }, 400)

    // odpojit Stravu i na její straně (když to neprojde, data u nás smažeme stejně)
    const { data: tok } = await admin.from('strava_tokens').select('access_token,refresh_token,expires_at').eq('user_id', user.id).maybeSingle()
    if (tok) {
      try {
        let access = tok.access_token
        if (tok.expires_at < Date.now() / 1000 + 60) {
          const r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: Deno.env.get('STRAVA_CLIENT_ID'), client_secret: Deno.env.get('STRAVA_CLIENT_SECRET'), grant_type: 'refresh_token', refresh_token: tok.refresh_token }) })
          access = (await r.json()).access_token || access
        }
        await fetch('https://www.strava.com/oauth/deauthorize?access_token=' + encodeURIComponent(access), { method: 'POST' })
      } catch { /* pokračujeme mazáním */ }
    }
    // uložené závody, výsledky, běhy a tokeny se smažou s účtem; přidané závody zůstanou bez vazby na člověka
    const { error } = await admin.auth.admin.deleteUser(user.id)
    if (error) return json({ error: 'Účet se nepodařilo smazat: ' + error.message }, 500)
    return json({ ok: true })
  } catch (e) {
    return json({ error: String(e?.message || e) }, 500)
  }
})
