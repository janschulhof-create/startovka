// @ts-nocheck
/* Analýza běžeckého tréninku – bez AI, podle osvědčených modelů:
 * - výkonnost (VDOT) podle vzorců J. Danielse,
 * - zatížení jako rTSS (běžecký Training Stress Score) z tempa vůči prahu, s úpravou na převýšení,
 * - fitness / únava / forma jako exponenciální průměry (42 a 7 dní), poměr akutní/chronické zátěže.
 * Výsledky jsou orientační, nenahrazují trenéra ani lékaře. */

const DAY = 864e5
const iso = (d) => d.toISOString().slice(0, 10)
const dayKey = (s) => String(s).slice(0, 10)

// ---- Daniels VDOT ----
const vo2 = (v) => -4.6 + 0.182258 * v + 0.000104 * v * v // v v m/min
const pct = (t) => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t) // t v min
export const vdotOf = (meters, seconds) => { const t = seconds / 60; return vo2(meters / t) / pct(t) }
/** Rychlost (m/min) při dané frakci VO2max. */
const speedAt = (vdot, frac) => { const c = 0.000104, b = 0.182258, a = -4.6 - frac * vdot; return (-b + Math.sqrt(b * b - 4 * c * a)) / (2 * c) }
/** Předpověď času na trati (s) – bisekce. */
export function predict(vdot, meters) {
  let lo = meters / 500 * 60, hi = meters / 80 * 60
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (vdotOf(meters, m) > vdot) lo = m; else hi = m }
  return (lo + hi) / 2
}
export const fmtTime = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0') }
export const fmtPace = (secPerKm) => { const s = Math.round(secPerKm); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
const paceOf = (vdot, frac) => 60000 / speedAt(vdot, frac) // s/km
export function paces(vdot) {
  return {
    easy: [paceOf(vdot, 0.70), paceOf(vdot, 0.62)],
    marathon: paceOf(vdot, 0.80),
    threshold: paceOf(vdot, 0.88),
    interval: paceOf(vdot, 0.98),
    reps: paceOf(vdot, 1.06),
  }
}

/** Odhad VDOT: závody (Strava workout_type 1 nebo výsledky z Rundaru) mají přednost, jinak nejlepší tréninkové běhy. */
export function estimateVdot(acts, rundarResults = [], now = new Date()) {
  const from = now.getTime() - 120 * DAY
  const cands = []
  acts.forEach((a) => {
    if (!a.distance || a.distance < 2500 || !a.moving_time) return
    const t = new Date(a.start_date_local).getTime(); if (t < from) return
    // převýšení zpomaluje – přičteme ekvivalent (100 m stoupání ≈ 0,6 km rovinky, konzervativně)
    const eqDist = a.distance + (a.elev_gain || 0) * 6
    const v = vdotOf(eqDist, a.moving_time)
    if (v > 20 && v < 85) cands.push({ v, race: a.workout_type === 1, date: dayKey(a.start_date_local), src: a.name })
  })
  rundarResults.forEach((r) => {
    if (!r.distance || !r.time || !r.date) return
    const p = r.time.split(':').map(Number); const sec = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]
    if (new Date(r.date).getTime() < from || sec < 300) return
    const v = vdotOf(r.distance * 1000, sec); if (v > 20 && v < 85) cands.push({ v, race: true, date: r.date, src: r.name })
  })
  if (!cands.length) return null
  const races = cands.filter((c) => c.race).sort((a, b) => b.v - a.v)
  // tréninkové běhy nejsou na maximum – vezmeme 2. nejlepší a přičteme malou rezervu
  const tr = cands.filter((c) => !c.race).sort((a, b) => b.v - a.v)
  const pick = tr.length ? tr[Math.min(1, tr.length - 1)] : null
  const trV = pick ? Math.min(tr[0].v, pick.v * 1.04) : 0
  if (races.length && races[0].v >= trV) return { vdot: races[0].v, basis: 'race', from: races[0] }
  if (pick) return { vdot: trV, basis: 'training', from: pick }
  return { vdot: races[0].v, basis: 'race', from: races[0] }
}

/** Zátěž jednoho běhu (rTSS). */
export function loadOf(a, thresholdPace) {
  if (!a.moving_time || !a.distance) return 0
  const eqDist = a.distance + (a.elev_gain || 0) * 6
  const pace = a.moving_time / (eqDist / 1000)
  const IF = Math.min(1.2, Math.max(0.5, thresholdPace / pace))
  return (a.moving_time / 3600) * IF * IF * 100
}

/** Hlavní analýza. acts = aktivity (běhy), race = nejbližší uložený závod {name, from, distance} nebo null. */
export function analyze(acts, { rundarResults = [], race = null, now = new Date() } = {}) {
  const runs = acts.filter((a) => a.distance > 500).sort((a, b) => String(a.start_date_local).localeCompare(String(b.start_date_local)))
  const est = estimateVdot(runs, rundarResults, now)
  const vdot = est ? est.vdot : null
  const thr = vdot ? paces(vdot).threshold : 300 // bez odhadu: práh 5:00/km

  // denní zátěž za posledních 180 dní
  const today = new Date(iso(now))
  const days = 180, daily = new Array(days).fill(0)
  runs.forEach((a) => { const i = days - 1 - Math.round((today - new Date(dayKey(a.start_date_local))) / DAY); if (i >= 0 && i < days) daily[i] += loadOf(a, thr) })
  let ctl = 0, atl = 0; const kC = 1 - Math.exp(-1 / 42), kA = 1 - Math.exp(-1 / 7)
  const series = daily.map((l) => { ctl += (l - ctl) * kC; atl += (l - atl) * kA; return { ctl, atl } })
  const fitness = ctl, fatigue = atl, form = ctl - atl, acwr = ctl > 1 ? atl / ctl : 0

  // týdenní objemy (posledních 12 týdnů, týden končí dnes)
  const weeks = []
  for (let w = 11; w >= 0; w--) {
    const end = today.getTime() - w * 7 * DAY + DAY, start = end - 7 * DAY
    const inW = runs.filter((a) => { const t = new Date(dayKey(a.start_date_local)).getTime(); return t >= start && t < end })
    weeks.push({ start: iso(new Date(start)), km: inW.reduce((s, a) => s + a.distance, 0) / 1000, runs: inW.length, time: inW.reduce((s, a) => s + (a.moving_time || 0), 0), elev: inW.reduce((s, a) => s + (a.elev_gain || 0), 0) })
  }
  const last4 = weeks.slice(-4), avgKm = last4.reduce((s, w) => s + w.km, 0) / 4, avgRuns = last4.reduce((s, w) => s + w.runs, 0) / 4
  const recent = runs.filter((a) => today - new Date(dayKey(a.start_date_local)) < 28 * DAY)
  const longest = recent.reduce((m, a) => Math.max(m, a.distance), 0) / 1000
  const totT = recent.reduce((s, a) => s + a.moving_time, 0), totD = recent.reduce((s, a) => s + a.distance, 0)
  const avgPace = totD ? totT / (totD / 1000) : null
  const lastRun = runs.length ? runs[runs.length - 1] : null
  const daysSince = lastRun ? Math.round((today - new Date(dayKey(lastRun.start_date_local))) / DAY) : null

  // stav
  let status
  if (runs.length < 4 || fitness < 8) status = { key: 'start', label: 'Rozbíháš se', color: '#5A5F66', text: 'Zatím je málo běhů na přesné závěry. Drž pravidelnost – 3 klidné běhy týdně jsou skvělý základ.' }
  else if (acwr > 1.5 || form < -30) status = { key: 'over', label: 'Přetížení', color: '#B42318', text: 'Za poslední týden jsi naběhal výrazně víc, než na co je tělo zvyklé. Roste riziko zranění – zařaď lehčí týden.' }
  else if (acwr > 1.3 || form < -15) status = { key: 'high', label: 'Vysoká zátěž', color: '#C2410C', text: 'Pořádně trénuješ, únava je znát. Dobré na budování, ale hlídej spánek a lehké dny opravdu lehké.' }
  else if (acwr < 0.75 && form > 10) status = { key: 'fresh', label: 'Odpočatý', color: '#24502F', text: 'Jsi čerstvý – ideální před závodem. Pokud žádný nemáš, můžeš přidat; dlouhé volno ale fitness snižuje.' }
  else status = { key: 'ok', label: 'Optimální zatížení', color: '#24502F', text: 'Zátěž odpovídá tomu, na co jsi zvyklý. Výborná zóna pro postupné zlepšování.' }

  const predictions = vdot ? [['5 km', 5000], ['10 km', 10000], ['Půlmaraton', 21097.5], ['Maraton', 42195]].map(([l, m]) => ({ label: l, time: predict(vdot, m) })) : []
  const plan = recommend({ status, avgKm, avgRuns, longest, vdot, race, now: today, daysSince })
  return { runs, est, vdot, paces: vdot ? paces(vdot) : null, fitness, fatigue, form, acwr, series, weeks, avgKm, avgRuns, longest, avgPace, lastRun, daysSince, status, predictions, plan }
}

/** Doporučený plán na příštích 7 dní. */
export function recommend({ status, avgKm, avgRuns, longest, vdot, race, now, daysSince }) {
  const P = vdot ? paces(vdot) : null
  const ep = P ? fmtPace(P.easy[0]) + '–' + fmtPace(P.easy[1]) + ' /km' : 'v pohodě, aby ses mohl(a) bavit'
  const tp = P ? fmtPace(P.threshold) + ' /km' : 'svižně, „komfortně těžko“'
  const ip = P ? fmtPace(P.interval) + ' /km' : 'rychle, ale udržitelně'
  const daysToRace = race ? Math.round((new Date(race.from) - now) / DAY) : null
  let mode = 'build', note = ''
  let target = Math.max(12, avgKm)
  if (race && daysToRace >= 0 && daysToRace <= 13) {
    mode = 'taper'
    target = avgKm * (daysToRace <= 6 ? 0.5 : 0.7)
    note = `Za ${daysToRace} ${daysToRace === 1 ? 'den' : daysToRace < 5 ? 'dny' : 'dní'} tě čeká ${race.name}. Ubíráme objem, intenzitu držíme krátkými úseky – přijdeš na start čerstvý.`
  } else if (status.key === 'over') { mode = 'recover'; target = avgKm * 0.6; note = 'Odpočinkový týden: jen klidné běhy, žádná intenzita. Únava odezní a forma se vrátí silnější.' }
  else if (status.key === 'start') { target = Math.max(10, avgKm * 1.1); note = 'Budujeme pravidelnost: krátké klidné běhy, žádný spěch.' }
  else if (status.key === 'high') { target = avgKm; note = 'Objem držíme, jedna kvalitní jednotka. Tělo si zvyká na zátěž.' }
  else { target = Math.min(avgKm * 1.08, avgKm + 6); note = 'Mírné navýšení objemu (do 10 %), jedna kvalitní jednotka a dlouhý běh.' }
  if (daysSince !== null && daysSince > 14) { mode = 'restart'; target = Math.min(target, Math.max(10, avgKm * 0.5)); note = 'Po delší pauze začni zlehka – polovina obvyklého objemu, jen klidně.' }

  const nRuns = Math.max(3, Math.min(6, Math.round(avgRuns) || 3))
  const long = mode === 'taper' ? Math.min(longest || 8, target * 0.35) : Math.min(Math.max(longest * 1.05, target * 0.3), target * 0.4)
  const quality = mode === 'build' || mode === 'taper' || (mode === 'restart' ? false : status.key === 'high')
  const qKm = quality ? (mode === 'taper' ? 6 : Math.max(6, target * 0.2)) : 0
  const easyN = nRuns - 1 - (quality ? 1 : 0)
  const easyKm = Math.max(3, (target - long - qKm) / Math.max(1, easyN))
  const r1 = (x) => Math.round(x * 2) / 2
  const sessions = []
  if (quality) {
    const wk = Math.floor(now.getTime() / (7 * DAY)) % 2
    sessions.push(mode === 'taper'
      ? { type: 'Ostřejší úseky', km: r1(qKm), desc: `2 km rozklus, 4× 400 m v tempu ${ip} (pauza 2 min klusem), 2 km výklus.` }
      : wk ? { type: 'Tempový běh', km: r1(qKm), desc: `2 km rozklus, 3× 8 min v tempu ${tp} (pauza 2 min), výklus.` }
        : { type: 'Intervaly', km: r1(qKm), desc: `2 km rozklus, 5× 3 min v tempu ${ip} (pauza 2 min klusem), výklus.` })
  }
  sessions.push({ type: mode === 'taper' ? 'Kratší delší běh' : 'Dlouhý běh', km: r1(long), desc: `Klidně, tempo ${ep}. ${mode === 'build' ? 'Posledních 10 minut můžeš lehce zrychlit.' : ''}` })
  for (let i = 0; i < easyN; i++) sessions.push({ type: 'Klidný běh', km: r1(easyKm), desc: `Tempo ${ep}.${i === 0 && quality ? ' Na konci 4–6× 20 s rovinky.' : ''}` })

  // rozvržení do dnů: kvalita út/st, dlouhý o víkendu, mezi nimi klid
  const days = []
  for (let i = 0; i < 7; i++) { const d = new Date(now.getTime() + (i + 1) * DAY); days.push({ date: iso(d), dow: d.getDay(), s: null }) }
  const map = {}
  const q = sessions.find((s) => s.type !== 'Dlouhý běh' && s.type !== 'Kratší delší běh' && s.type !== 'Klidný běh')
  const lg = sessions.find((s) => s.type === 'Dlouhý běh' || s.type === 'Kratší delší běh')
  const easy = sessions.filter((s) => s.type === 'Klidný běh')
  // dlouhý běh: nejbližší víkend (nebo poslední slot)
  let longDay = days.findIndex((d) => d.dow === 0); if (longDay < 0) longDay = 6
  if (race && daysToRace >= 1 && daysToRace <= 7) { longDay = -1 }
  if (longDay >= 0) map[longDay] = lg
  // kvalita: 3–4 dny před dlouhým během / závodem
  const anchor = race && daysToRace >= 1 && daysToRace <= 7 ? daysToRace - 1 : longDay
  if (q) { let qd = Math.max(0, anchor - 4); while (map[qd] && qd < 6) qd++; map[qd] = q }
  // klidné běhy: rozprostřít, nikdy ne den před závodem s větším objemem
  let ei = 0
  const freeOrder = [1, 3, 5, 2, 4, 0, 6]
  const raceIdx = race && daysToRace >= 1 && daysToRace <= 7 ? daysToRace - 1 : -1
  if (raceIdx >= 0) map[raceIdx] = { type: 'Závod', km: race.distance || null, desc: race.name + (P && race.distance ? ` – odhad cíle ${fmtTime(predict(vdot, race.distance * 1000))}` : '') }
  if (raceIdx >= 1) { map[raceIdx - 1] = { type: 'Výklus', km: 3, desc: 'Lehce 20 min + 3 rovinky. Zítra závodíš!' }; ei++ }
  // klidné běhy na dny co nejdál od ostatních běhů (rovnoměrné rozložení)
  while (ei < easy.length) {
    const used = Object.keys(map).map(Number)
    let best = -1, bestD = -1
    for (const d of freeOrder) {
      if (map[d] || (raceIdx >= 0 && d > raceIdx)) continue
      const dist = used.length ? Math.min(...used.map((u) => Math.abs(u - d))) : 9
      if (dist > bestD) { bestD = dist; best = d }
    }
    if (best < 0) break
    map[best] = easy[ei++]
  }
  days.forEach((d, i) => { d.s = map[i] || null })
  const totalKm = days.reduce((s, d) => s + (d.s && d.s.type !== 'Závod' ? d.s.km || 0 : 0), 0)
  return { mode, note, target: r1(target), totalKm: r1(totalKm), days }
}
