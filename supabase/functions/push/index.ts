// Rundar – upozornění v prohlížeči / mobilu (web push). Jen pro toho, kdo si je sám zapne v Můj profil.
// Akce: key, status, subscribe, unsubscribe, test (přihlášený uživatel) a run (ranní rozesílka z cronu).
// "run" může zavolat kdokoli, ale nic tím nezíská: každé upozornění se díky push_log pošle jen jednou a jen přes den.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const SITE = 'https://www.rundar.run'
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
// posíláme jen na skutečné push servery prohlížečů
const PUSH_HOST = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/
const okEndpoint = (e: string) => { try { const u = new URL(e); return u.protocol === 'https:' && !u.port && PUSH_HOST.test(u.hostname) } catch { return false } }

// ---- šifrování zprávy (RFC 8291) a podpis VAPID (RFC 8292) ----
const enc = new TextEncoder()
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o }
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8))
}
export async function encrypt(text: string, p256dh: string, authSecret: string) {
  const ua = unb64u(p256dh), salt = crypto.getRandomValues(new Uint8Array(16))
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey))
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256))
  const ikm = await hkdf(unb64u(authSecret), shared, cat(enc.encode('WebPush: info\0'), ua, as), 32)
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12)
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(enc.encode(text), new Uint8Array([2]))))
  return cat(salt, new Uint8Array([0, 0, 16, 0, as.length]), as, body)
}
export async function vapid(endpoint: string, cfg: { public_key: string; private_jwk: JsonWebKey }) {
  const key = await crypto.subtle.importKey('jwk', cfg.private_jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const h = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const p = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:ahoj@rundar.run' })))
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(h + '.' + p))
  return 'vapid t=' + h + '.' + p + '.' + b64u(sig) + ', k=' + cfg.public_key
}

type Msg = { title: string; body: string; url: string; tag: string }
type Race = { id: string; name: string; from: string; to: string | null; start: string | null; place: string; lat: number; lon: number }

const prague = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(d)
const days = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5)
const fmt = (iso: string) => Number(iso.slice(8)) + '. ' + Number(iso.slice(5, 7)) + '.'
const dny = (n: number) => (n < 5 ? n + ' dny' : n + ' dní')
const town = (p: string) => String(p || '').split(' – ')[0]
const url = (id: string) => '/zavod/' + id + '/'
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(x))
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
    const body = await req.json().catch(() => ({}))
    const all = async (q: (a: number, b: number) => any) => { const o: any[] = []; for (let i = 0; ; i += 1000) { const { data, error } = await q(i, i + 999); if (error) throw new Error(error.message); o.push(...(data || [])); if (!data || data.length < 1000) return o } }
    // klíče si funkce vytvoří sama při prvním použití; soukromý klíč neopustí server
    const config = async () => {
      let { data } = await db.from('push_config').select('*').eq('id', 1).maybeSingle()
      if (!data) {
        const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair
        await db.from('push_config').upsert({ id: 1, public_key: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), private_jwk: await crypto.subtle.exportKey('jwk', k.privateKey) }, { onConflict: 'id', ignoreDuplicates: true })
        data = (await db.from('push_config').select('*').eq('id', 1).single()).data
      }
      return data!
    }
    const send = async (sub: any, m: Msg, cfg: any) => {
      if (!okEndpoint(sub.endpoint)) return false
      const r = await fetch(sub.endpoint, { method: 'POST', redirect: 'error', headers: { Authorization: await vapid(sub.endpoint, cfg), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'normal' }, body: await encrypt(JSON.stringify(m), sub.p256dh, sub.auth) })
      await r.body?.cancel().catch(() => {})
      if (r.status === 404 || r.status === 410) await db.from('push_subs').delete().eq('id', sub.id) // prohlížeč odběr zrušil
      return r.ok
    }

    if (body.action === 'run') {
      const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Prague', hour: '2-digit', hour12: false }).format(new Date()))
      if (hour < 7 || hour > 20) return json({ ok: true, skipped: 'noc' })
      const today = prague()
      const res = await fetch(SITE + '/races.json')
      if (!res.ok) return json({ error: 'races.json ' + res.status }, 502)
      const races: Race[] = (await res.json()).map((r: any) => ({ id: r.id, name: r.name, from: r.from, to: r.to || null, start: r.start || null, place: r.place, lat: r.lat, lon: r.lon }))
      const have = new Set(races.map((r) => r.id))
      for (const u of await all((a, b) => db.from('user_races').select('id,name,date_from,date_to,start_time,place,lat,lon').eq('hidden', false).gte('date_from', today).order('id').range(a, b))) {
        const id = 'u-' + u.id
        if (!have.has(id)) races.push({ id, name: u.name, from: u.date_from, to: u.date_to || null, start: u.start_time ? String(u.start_time).slice(0, 5) : null, place: u.place, lat: u.lat, lon: u.lon })
      }
      if (races.length < 50) return json({ error: 'Podezřele málo závodů, nic neposílám.' }, 502)
      const snaps = await all((a, b) => db.from('race_snap').select('*').order('race_id').range(a, b))
      const old = new Map(snaps.map((s) => [s.race_id, s])), cur = new Map(races.map((r) => [r.id, r]))
      const first = snaps.length === 0 // první běh jen uloží stav, nic nehlásí jako nové
      const subs = await all((a, b) => db.from('push_subs').select('*').order('id').range(a, b))
      const { data: rl } = await db.from('race_result_links').select('race_id').eq('status', 'ok').gte('approved_at', new Date(Date.now() - 3 * 864e5).toISOString()).limit(1000)
      const venku = new Set((rl || []).map((x) => x.race_id))
      const stats = { races: races.length, subs: subs.length, sent: 0, failed: 0, fresh: 0 }
      const fresh = first ? [] : races.filter((r) => !old.has(r.id) && r.from >= today)
      stats.fresh = fresh.length
      if (subs.length) {
        const cfg = await config(), users = [...new Set(subs.map((s) => s.user_id))]
        for (const uid of users) {
          const mine = subs.filter((s) => s.user_id === uid)
          const [{ data: sv }, { data: rs }, { data: lg }] = await Promise.all([
            db.from('saved_races').select('race_id').eq('user_id', uid), db.from('user_results').select('race_id').eq('user_id', uid), db.from('push_log').select('key').eq('user_id', uid)])
          const done = new Set((rs || []).map((x) => x.race_id)), log = new Set((lg || []).map((x) => x.key)), saved = new Set((sv || []).map((x) => x.race_id))
          const out: { key: string; m: Msg }[] = []
          for (const id of saved) {
            const r = cur.get(id), o = old.get(id)
            if (r) {
              const d = days(today, r.from), kde = town(r.place) + (r.start ? ', start ' + r.start : '')
              const oStart = o?.start || null
              if (o && r.from >= today && o.from_date !== r.from) out.push({ key: 'zmena:' + id + ':' + r.from, m: { title: 'Změna termínu: ' + r.name, body: 'Nový termín je ' + fmt(r.from) + ' (dřív ' + fmt(o.from_date) + '). Ověř si ho u pořadatele.', url: url(id), tag: id } })
              else if (o && r.from >= today && r.start && oStart !== r.start) out.push({ key: 'start:' + id + ':' + r.start, m: { title: r.name, body: oStart ? 'Start se změnil z ' + oStart + ' na ' + r.start + '.' : 'Známe čas startu: ' + r.start + '.', url: url(id), tag: id } })
              if (d === 1) out.push({ key: 'zitra:' + id + ':' + r.from, m: { title: 'Zítra běžíš: ' + r.name, body: kde + '. Ať to letí!', url: url(id), tag: id } })
              else if (d >= 3 && d <= 7) out.push({ key: 'tyden:' + id + ':' + r.from, m: { title: (d === 7 ? 'Za týden běžíš: ' : 'Za ' + dny(d) + ' běžíš: ') + r.name, body: fmt(r.from) + ', ' + kde + '.', url: url(id), tag: id } })
            }
            if (venku.has(id) && (r || o)) out.push({ key: 'venku:' + id, m: { title: 'Výsledky jsou venku', body: (r ? r.name : o.name) + ': odkaz na celou výsledkovku máš u závodu.', url: url(id), tag: 'vy-' + id } })
            const e = o || (r && { name: r.name, from_date: r.from, to_date: r.to })
            if (e && !done.has(id)) { const p = days(e.to_date || e.from_date, today); if (p >= 1 && p <= 2) out.push({ key: 'vysledek:' + id, m: { title: 'Jak to dopadlo?', body: 'Zapiš si výsledek ze závodu ' + e.name + '.', url: '/?vysledek=1', tag: 'v-' + id } }) }
          }
          const near = mine.find((s) => s.want_near && s.lat != null && s.lon != null)
          if (near && fresh.length) {
            const n = fresh.filter((r) => !saved.has(r.id) && typeof r.lat === 'number' && km({ lat: Number(near.lat), lon: Number(near.lon) }, r) <= 30).sort((a, b) => a.from.localeCompare(b.from))
            if (n.length) out.push({ key: 'okoli:' + today, m: { title: n.length === 1 ? 'Nový závod poblízku' : 'Nové závody poblízku: ' + n.length, body: n.slice(0, 3).map((r) => r.name + ' (' + fmt(r.from) + ', ' + town(r.place) + ')').join(' · '), url: n.length === 1 ? url(n[0].id) : '/', tag: 'okoli' } })
          }
          const rank = (k: string) => ['zmena', 'start', 'zitra', 'tyden', 'venku', 'vysledek', 'okoli'].indexOf(k.split(':')[0])
          for (const x of out.filter((x) => !log.has(x.key)).sort((a, b) => rank(a.key) - rank(b.key)).slice(0, 4)) {
            // nejdřív zapsat, pak poslat – souběžný běh nic nepošle podruhé
            const { data: ins } = await db.from('push_log').upsert({ user_id: uid, key: x.key }, { onConflict: 'user_id,key', ignoreDuplicates: true }).select('key')
            if (!ins || !ins.length) continue
            let ok = false
            for (const s of mine) { if (x.key.startsWith('okoli:') && !s.want_near) continue; try { ok = (await send(s, x.m, cfg)) || ok } catch { /* další zařízení */ } }
            if (ok) stats.sent++; else { stats.failed++; await db.from('push_log').delete().eq('user_id', uid).eq('key', x.key) }
          }
        }
      }
      const ch = races.filter((r) => { const o = old.get(r.id); return !o || o.name !== r.name || o.from_date !== r.from || (o.to_date || null) !== r.to || (o.start || null) !== r.start || o.place !== r.place })
      for (let i = 0; i < ch.length; i += 500) {
        const { error } = await db.from('race_snap').upsert(ch.slice(i, i + 500).map((r) => ({ race_id: r.id, name: r.name, from_date: r.from, to_date: r.to, start: r.start, place: r.place, lat: r.lat, lon: r.lon, updated_at: new Date().toISOString() })))
        if (error) return json({ error: error.message, ...stats }, 500)
      }
      return json({ ok: true, ...stats })
    }

    const { data: ud } = await db.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''))
    const user = ud?.user
    if (!user) return json({ error: 'Nejsi přihlášený.' }, 401)
    if (body.action === 'key') return json({ key: (await config()).public_key })
    const endpoint = String(body.endpoint || '')
    if (body.action === 'status') { const { data } = await db.from('push_subs').select('want_near').eq('user_id', user.id).eq('endpoint', endpoint).maybeSingle(); return json({ on: !!data, near: !!data?.want_near }) }
    if (body.action === 'unsubscribe') { await db.from('push_subs').delete().eq('user_id', user.id).eq('endpoint', endpoint); return json({ ok: true }) }
    if (body.action === 'subscribe') {
      const p = String(body.p256dh || ''), a = String(body.auth || '')
      if (!okEndpoint(endpoint) || endpoint.length > 1000) return json({ error: 'Tenhle prohlížeč upozornění nepodporuje.' }, 400)
      if (!/^[\w-]{80,100}$/.test(p) || !/^[\w-]{16,40}$/.test(a)) return json({ error: 'Neplatný odběr.' }, 400)
      const near = body.near === true && Number.isFinite(body.lat) && Number.isFinite(body.lon) && Math.abs(body.lat) <= 90 && Math.abs(body.lon) <= 180
      const { count } = await db.from('push_subs').select('id', { count: 'exact', head: true }).eq('user_id', user.id).neq('endpoint', endpoint)
      if ((count || 0) >= 10) return json({ error: 'Upozornění máš zapnutá na příliš mnoha zařízeních.' }, 400)
      const { error } = await db.from('push_subs').upsert({ user_id: user.id, endpoint, p256dh: p, auth: a, want_near: near, lat: near ? Math.round(body.lat * 100) / 100 : null, lon: near ? Math.round(body.lon * 100) / 100 : null }, { onConflict: 'endpoint' })
      return error ? json({ error: error.message }, 500) : json({ ok: true, near })
    }
    if (body.action === 'test') {
      const { data: s } = await db.from('push_subs').select('*').eq('user_id', user.id).eq('endpoint', endpoint).maybeSingle()
      if (!s) return json({ error: 'Upozornění tu nejsou zapnutá.' }, 400)
      const ok = await send(s, { title: 'Upozornění fungují 👟', body: 'Takhle ti dáme vědět o tvých závodech.', url: '/', tag: 'test' }, await config())
      return ok ? json({ ok: true }) : json({ error: 'Zprávu se nepodařilo doručit.' }, 502)
    }
    return json({ error: 'Neznámá akce' }, 400)
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500)
  }
})
