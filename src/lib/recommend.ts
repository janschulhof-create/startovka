// @ts-nocheck
// „Doporučeno pro tebe“ – podobné závody podle uložených závodů a zapsaných výsledků:
// stejný typ (silnice/trail/vrch), podobná délka tratí, podobná velikost akce, v oblasti, kde běháš.

const R0 = 6371, rad = Math.PI / 180
const dist = (a, b) => { const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad; const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2; return 2 * R0 * Math.asin(Math.sqrt(x)) * 1.3 }
const size = (r) => (r.status === 'oficialni' ? 1 : 0) + (r.series ? 1 : 0) + (r.tracks.length >= 3 ? 1 : 0) + (r.links && r.links.reg ? 1 : 0)

export function recommend(races, savedIds, home, today, limit = 6) {
  const saved = races.filter((r) => savedIds.includes(r.id))
  if (!saved.length) return []
  const surf = {}; saved.forEach((r) => { surf[r.surface] = (surf[r.surface] || 0) + 1 })
  const top = Object.entries(surf).sort((a, b) => b[1] - a[1])[0][0]
  const kms = saved.flatMap((r) => r.tracks.map((t) => +t[0])).filter((x) => x > 0)
  const avgSize = saved.reduce((s, r) => s + size(r), 0) / saved.length
  // oblast: domov + místa uložených závodů; dosah podle toho, jak daleko běžně jezdíš
  const centers = [home, ...saved].filter((c) => typeof c.lat === 'number')
  const usual = Math.max(...saved.map((r) => dist(home, r)))
  const reach = Math.min(180, Math.max(45, usual * 1.2))
  const horizon = new Date(Date.parse(today) + 150 * 86400000).toISOString().slice(0, 10)
  const out = []
  for (const r of races) {
    if (savedIds.includes(r.id) || r.from < today || r.from > horizon || (r.user && r.reported >= 3) || typeof r.lat !== 'number') continue
    const d = Math.min(...centers.map((c) => dist(c, r)))
    if (d > reach) continue
    let s = 0
    if (r.surface === top) s += 2; else if (surf[r.surface]) s += 1
    if (kms.length && r.tracks.some((t) => kms.some((k) => Math.abs(t[0] - k) <= Math.max(2, k * 0.25)))) s += 2
    s += 1.5 * (1 - d / reach)
    s += 1 - Math.min(1, Math.abs(size(r) - avgSize) / 2)
    if (r.series && saved.some((x) => x.series === r.series)) s += 1.5
    if (s >= 3.2) out.push([s, r])
  }
  out.sort((a, b) => b[0] - a[0] || a[1].from.localeCompare(b[1].from))
  // nanejvýš 2 závody ve stejný den, ať je výběr pestrý
  const perDay = {}, res = []
  for (const [, r] of out) { if ((perDay[r.from] = (perDay[r.from] || 0) + 1) > 2) continue; res.push(r); if (res.length >= limit) break }
  return res
}
