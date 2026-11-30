// Rundar – noční doplňování popisů závodů z detailu závodu v termínovce ČAS (ceskybeh.cz).
// Bere jen krátký popis, který tam uvedl pořadatel (odstavec „lead“), bez kontaktů. Uloží do race_info i s odkazem na zdroj.
// Každý běh zpracuje max. ~70 závodů (nejbližší termíny první); popis se po 30 dnech obnoví.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { parse } from 'npm:node-html-parser@6.1.13'

const UA = 'RundarBot/1.0 (+https://www.rundar.run; ahoj@rundar.run)'
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const clean = (s: string) => s
  .replace(/\s+/g, ' ')
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '')            // e-maily
  .replace(/(\+?420\s?)?\d{3}\s?\d{3}\s?\d{3}/g, '')    // telefony
  .replace(/\s+([,.;:])/g, '$1').replace(/[,;:]\s*$/, '').replace(/\s{2,}/g, ' ').trim()

Deno.serve(async () => {
  const t0 = Date.now()
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const today = new Date().toISOString().slice(0, 10)
  const horizon = new Date(Date.now() + 200 * 86400000).toISOString().slice(0, 10)
  // kandidáti: závody z noční synchronizace ČAS + statický seznam (races.json má u závodu odkaz na ČAS, pokud existuje)
  const cand = new Map<string, { url: string; from: string }>()
  const { data: feed } = await db.from('race_feed').select('id,data').eq('source', 'cb').limit(5000)
  for (const f of feed || []) { const d: any = f.data || {}; if (d.detail && d.from >= today && d.from <= horizon) cand.set(f.id, { url: d.detail, from: d.from }) }
  try {
    const list = await fetch('https://www.rundar.run/races.json').then((r) => (r.ok ? r.json() : []))
    for (const r of list) if (r.cas && r.from >= today && r.from <= horizon && !cand.has(r.id)) cand.set(r.id, { url: r.cas, from: r.from })
  } catch { /* races.json nedostupné – stačí feed */ }
  const { data: have } = await db.from('race_info').select('race_id,fetched_at').limit(10000)
  const fresh = new Set((have || []).filter((h: any) => Date.now() - new Date(h.fetched_at).getTime() < 30 * 86400000).map((h: any) => h.race_id))
  const todo = [...cand.entries()].filter(([id]) => !fresh.has(id)).sort((a, b) => a[1].from.localeCompare(b[1].from))
  const stats = { candidates: cand.size, todo: todo.length, saved: 0, withText: 0, errors: 0 }
  for (const [id, c] of todo) {
    if (Date.now() - t0 > 110000) break
    try {
      const r = await fetch(c.url, { headers: { 'User-Agent': UA } })
      if (!r.ok) { stats.errors++; continue }
      const doc = parse(await r.text())
      const p = doc.querySelector('.race-detail p.lead') // jen popis v detailu závodu (jinde na stránce je text o termínovce)
      let descr = p ? clean(p.text) : ''
      if (descr.length < 25 || /nejkompletnější a jedinou oficiální Termínovku/i.test(descr)) descr = ''
      if (descr.length > 900) descr = descr.slice(0, 900).replace(/\s+\S*$/, '') + '…'
      const { error } = await db.from('race_info').upsert({ race_id: id, descr: descr || null, source: 'cas', source_url: c.url, fetched_at: new Date().toISOString() })
      if (error) { stats.errors++; continue }
      stats.saved++; if (descr) stats.withText++
    } catch { stats.errors++ }
    await sleep(700)
  }
  return json({ ok: true, ...stats })
})
