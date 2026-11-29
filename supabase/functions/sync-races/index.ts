// Rundar – noční synchronizace závodů z oficiální termínovky Českého atletického svazu (ceskybeh.cz).
// Bere jen základní fakta o závodě (název, datum, místo, kraj, délky tratí, typ, start) a odkaz zpět na zdroj.
// Spouští se z pg_cron jednou denně; běh častější než 1× za 50 min se ignoruje; v noci běží každou hodinu (01–05), aby se stihlo dohledat souřadnice.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { parse } from 'npm:node-html-parser@6.1.13'

const UA = 'RundarBot/1.0 (+https://www.rundar.run; ahoj@rundar.run)'
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const MON: Record<string, number> = { ledna: 1, února: 2, března: 3, dubna: 4, května: 5, června: 6, července: 7, srpna: 8, září: 9, října: 10, listopadu: 11, prosince: 12 }
const KRAJ: Record<string, string> = {
  praha: 'Praha', 'středočeský': 'Středočeský', 'jihočeský': 'Jihočeský', 'plzeňský': 'Plzeňský', 'karlovarský': 'Karlovarský', 'ústecký': 'Ústecký',
  'liberecký': 'Liberecký', 'královéhradecký': 'Královéhradecký', 'pardubický': 'Pardubický', 'vysočina': 'Vysočina', 'jihomoravský': 'Jihomoravský',
  'olomoucký': 'Olomoucký', olomouc: 'Olomoucký', 'zlínský': 'Zlínský', 'moravskoslezský': 'Moravskoslezský',
}
const surf = (t: string) => { t = t.toLowerCase(); return /vrch/.test(t) ? 'vrch' : /kros|trail/.test(t) ? 'trail' : /smí/.test(t) ? 'smiseny' : /silnice|asfalt/.test(t) ? 'silnice' : 'neuvedeno' }
const iso = (d: Date) => d.toISOString().slice(0, 10)
const czd = (d: Date) => d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear()
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

let PLACES: Record<string, [number, number]> | null = null
async function geocode(place: string, region: string) {
  // 1) známá místa z Rundaru (www.rundar.run/places.json)
  if (!PLACES) PLACES = await fetch('https://www.rundar.run/places.json').then((r) => r.ok ? r.json() : {}).catch(() => ({}))
  const k = place.split(' – ')[0].split(',')[0].trim().toLowerCase()
  const k2 = k.replace(/\s*-\s*.*$/, '').replace(/ \d+$/, '')
  const hit = PLACES![k] || PLACES![k2]
  if (hit) return { lat: hit[0], lon: hit[1], how: 'places' }
  const q = place.replace(/\s*-\s*/g, ' ') + ', ' + (region === 'Praha' ? 'Praha' : region ? region + ' kraj' : '') + ', Česko'
  // 2) Photon (OpenStreetMap)
  try {
    const r = await fetch('https://photon.komoot.io/api/?limit=1&lang=de&q=' + encodeURIComponent(q.replace(', Česko', '')) + '&bbox=12.0,48.5,18.9,51.1', { headers: { 'User-Agent': UA } })
    if (r.ok) { const j = await r.json(); const c = j?.features?.[0]?.geometry?.coordinates; if (c) return { lat: Math.round(c[1] * 1000) / 1000, lon: Math.round(c[0] * 1000) / 1000, how: 'photon' } }
  } catch (_) { /* dál */ }
  // 3) Nominatim
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=cz&q=' + encodeURIComponent(q), { headers: { 'User-Agent': UA, 'Accept-Language': 'cs' } })
  if (!r.ok) return null
  const a = await r.json()
  return a && a[0] ? { lat: Math.round(+a[0].lat * 1000) / 1000, lon: Math.round(+a[0].lon * 1000) / 1000, how: 'nominatim' } : null
}

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: last } = await db.from('race_sync_log').select('started_at').eq('source', 'cb').order('started_at', { ascending: false }).limit(1)
  if (last && last[0] && Date.now() - new Date(last[0].started_at).getTime() < 50 * 60 * 1000) return json({ skipped: 'ran recently' })
  const { data: log } = await db.from('race_sync_log').insert({ source: 'cb' }).select('id').single()
  const stats = { seen: 0, inserted: 0, updated: 0, geocoded: 0 }
  try {
    const now = new Date(), to = new Date(Date.now() + 365 * 86400000)
    const items: any[] = []
    for (let page = 0; page < 80; page++) {
      const u = `https://ceskybeh.cz/terminovka/?advanced=1&region=0&rlength=0&rtype=0&search=&dfrom=${czd(now)}&dto=${czd(to)}&page=${page}`
      const r = await fetch(u, { headers: { 'User-Agent': UA } })
      if (!r.ok) throw new Error('ČAS HTTP ' + r.status)
      const doc = parse(await r.text())
      const rows = doc.querySelectorAll('.race-single')
      if (!rows.length) break
      for (const el of rows) {
        const loc = el.getAttribute('data-location') || ''
        const slug = (loc.match(/zavody\/([^/?]+)/) || [])[1]
        if (!slug) continue
        const t = el.textContent.replace(/\s+/g, ' ')
        const dm = t.match(/(\d{1,2})\. (\S+) (\d{4})/)
        if (!dm || !MON[dm[2]]) continue
        const from = dm[3] + '-' + String(MON[dm[2]]).padStart(2, '0') + '-' + dm[1].padStart(2, '0')
        const g = (k: string) => ((t.match(new RegExp(k + ': (.+?)(?= Start:| Délka tratí:| Typ závodu:| Pořadatel:| Kraj:|$)')) || [])[1] || '').trim()
        const kraj = KRAJ[g('Kraj').toLowerCase()] || ''
        const km = g('Délka tratí').split('/').map((x) => parseFloat(x.replace(',', '.'))).filter((x) => x > 0 && x < 400)
        const name = (el.querySelector('h4')?.textContent || '').replace(/^DOPORUČUJEME\s*/i, '').replace(/[®™]/g, '').trim()
        const place = (el.querySelector('.cb-iframe-place')?.textContent || '').replace(/[()]/g, '').trim()
        if (!name || !place) continue
        items.push({ id: 'cb-' + slug, data: { name, from, place, region: kraj, surface: surf(g('Typ závodu')), tracks: [...new Set(km)], start: g('Start') || null, organizer: g('Pořadatel') || null, detail: 'https://ceskybeh.cz/zavody/' + slug + '/' } })
      }
      await sleep(400)
    }
    stats.seen = items.length
    if (items.length < 20) throw new Error('Podezřele málo závodů (' + items.length + ') – nic neměním.')
    const { data: existing } = await db.from('race_feed').select('id,data,updated_at').eq('source', 'cb').limit(5000)
    const ex = new Map((existing || []).map((x: any) => [x.id, x.data]))
    const exU = new Map((existing || []).map((x: any) => [x.id, x.updated_at]))
    const rows: any[] = []
    let tries = 0
    for (const it of items) {
      const old: any = ex.get(it.id)
      if (old && old.lat) { it.data.lat = old.lat; it.data.lon = old.lon }
      else if (tries++ < 80) {
        const c = await geocode(it.data.place, it.data.region).catch(() => null)
        if (c) { it.data.lat = c.lat; it.data.lon = c.lon; stats.geocoded++ }
        if (!c || c.how !== 'places') await sleep(1100) // max 1 dotaz/s na veřejné geokodéry
      }
      const changed = !old || ['name', 'from', 'place', 'start', 'surface'].some((k) => old[k] !== it.data[k]) || JSON.stringify(old.tracks) !== JSON.stringify(it.data.tracks) || (!old.lat && it.data.lat)
      if (!old) stats.inserted++; else if (changed) stats.updated++
      rows.push({ id: it.id, source: 'cb', data: it.data, last_seen: new Date().toISOString(), updated_at: changed || !exU.get(it.id) ? new Date().toISOString() : exU.get(it.id) })
    }
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await db.from('race_feed').upsert(rows.slice(i, i + 200))
      if (error) throw new Error(error.message)
    }
    await db.from('race_sync_log').update({ finished_at: new Date().toISOString(), ...stats }).eq('id', log!.id)
    return json({ ok: true, ...stats })
  } catch (e) {
    await db.from('race_sync_log').update({ finished_at: new Date().toISOString(), ...stats, error: String((e as Error)?.message || e) }).eq('id', log!.id)
    return json({ error: String((e as Error)?.message || e), ...stats }, 500)
  }
})
