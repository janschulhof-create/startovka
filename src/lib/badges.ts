// @ts-nocheck
// Rundar – body, úrovně a odznaky (počítá se z dat uživatele, nic se neukládá navíc)

export const LEVELS = [
  [0, 'Indián', 'Každý maraton začíná prvním krokem.'],
  [40, 'Hobby', 'Běháš pro radost a máš první cíle.'],
  [100, 'Běžec', 'Závody se stávají tvou rutinou.'],
  [200, 'Vytrvalec', 'Kalendář plný startů.'],
  [350, 'Půlmaratonec', 'Na startu tě znají jménem.'],
  [550, 'Maratonec', 'Běžecká sezóna je tvůj život.'],
  [800, 'Ultra legenda', 'Kde je start, tam jsi ty.'],
]

const km = (r) => Math.max(0, ...(r.tracks || []).map((t) => +t[0] || 0))
const parseKm = (s) => { const m = String(s || '').replace(',', '.').match(/[\d.]+/); return m ? parseFloat(m[0]) : 0 }

// ctx: { user, savedRaces, myRes, strava (bool), activities [{start_date_local, distance}], added (počet přidaných závodů), today 'YYYY-MM-DD' }
export function computeProfile(ctx) {
  const { savedRaces = [], myRes = {}, activities = [], today } = ctx
  const past = savedRaces.filter((r) => (r.to || r.from) < today)
  // Strava: aktivita ve dni závodu s délkou blízko některé trati
  const verified = new Map()
  for (const r of past) {
    const day = r.from
    const acts = activities.filter((a) => String(a.start_date_local).slice(0, 10) === day || (r.to && String(a.start_date_local).slice(0, 10) === r.to))
    const hit = acts.find((a) => { const d = a.distance / 1000; return d > 1 && (!r.tracks.length || r.tracks.some((t) => Math.abs(d - t[0]) <= Math.max(1.2, t[0] * 0.2))) })
    if (hit) verified.set(r.id, hit.distance / 1000)
  }
  const withRes = past.filter((r) => myRes[r.id] && (myRes[r.id].time || myRes[r.id].place))
  const doneIds = new Set([...past.filter((r) => verified.has(r.id) || myRes[r.id]).map((r) => r.id)])
  // „Doběhnuto“ = uložený proběhlý závod potvrzený zapsaným výsledkem nebo aktivitou ze Stravy
  const done = past.filter((r) => doneIds.has(r.id))
  const distOf = (r) => parseKm(myRes[r.id] && myRes[r.id].distance) || verified.get(r.id) || (doneIds.has(r.id) ? ((ctx.myDist || {})[r.id] || km(r)) : 0)
  const maxConfirmed = Math.max(0, ...past.filter((r) => doneIds.has(r.id)).map(distOf))
  const regions = new Set(done.map((r) => r.region).filter(Boolean))

  const B = [
    { id: 'start', icon: '🏁', name: 'Na startu', desc: 'Založ si účet na Rundaru', pts: 10, ok: !!ctx.user },
    { id: 'cil', icon: '🎯', name: 'Mám cíl', desc: 'Ulož si první závod do kalendáře', pts: 10, ok: savedRaces.length >= 1 },
    { id: 'planovac', icon: '🗓️', name: 'Plánovač sezóny', desc: 'Měj v kalendáři 5 závodů', pts: 20, ok: savedRaces.length >= 5, prog: [savedRaces.length, 5] },
    { id: 'strava', icon: '🔗', name: 'Napojeno', desc: 'Propoj Rundar se Stravou', pts: 20, ok: !!ctx.strava },
    { id: 'pruzkumnik', icon: '🧭', name: 'Průkopník', desc: 'Přidej závod, který v kalendáři chyběl', pts: 25, ok: (ctx.added || 0) >= 1 },
    { id: 'finiser', icon: '🏅', name: 'Finišer', desc: 'Doběhni závod a potvrď ho výsledkem nebo Stravou', pts: 30, ok: done.length >= 1 },
    { id: 'zapis', icon: '⏱️', name: 'Stopky v ruce', desc: 'Zapiš si svůj výsledek ze závodu', pts: 15, ok: withRes.length >= 1 },
    { id: 'overeno', icon: '✅', name: 'Ověřeno Stravou', desc: 'Závod potvrzený aktivitou ze Stravy', pts: 25, ok: verified.size >= 1 },
    { id: 'desitka', icon: '🔟', name: 'Desítkař', desc: 'Doběhni závod na 10 km a víc', pts: 20, ok: maxConfirmed >= 9.5 },
    { id: 'pulmaraton', icon: '🥈', name: 'Půlmaratonec', desc: 'Doběhni půlmaraton (21 km)', pts: 40, ok: maxConfirmed >= 20.5 },
    { id: 'maraton', icon: '🥇', name: 'Maratonec', desc: 'Doběhni maraton (42 km)', pts: 80, ok: maxConfirmed >= 41.5 },
    { id: 'ultra', icon: '🦄', name: 'Ultra', desc: 'Doběhni závod delší než maraton', pts: 120, ok: maxConfirmed >= 43 },
    { id: 'horal', icon: '⛰️', name: 'Horal', desc: 'Doběhni trail nebo běh do vrchu', pts: 20, ok: done.some((r) => r.surface === 'trail' || r.surface === 'vrch') },
    { id: 'cestovatel', icon: '🗺️', name: 'Cestovatel', desc: 'Závody ve 3 různých krajích', pts: 30, ok: regions.size >= 3, prog: [regions.size, 3] },
    { id: 'sezona', icon: '🔥', name: 'Sezóna v plamenech', desc: 'Doběhni 5 závodů', pts: 50, ok: done.length >= 5, prog: [done.length, 5] },
    { id: 'silvestr', icon: '🎆', name: 'Silvestrovský', desc: 'Poběž závod na Silvestra', pts: 15, ok: done.some((r) => r.from.slice(5) === '12-31') },
    { id: 'zimni', icon: '❄️', name: 'Zimní běžec', desc: 'Doběhni závod v prosinci, lednu nebo únoru', pts: 15, ok: done.some((r) => ['12', '01', '02'].includes(r.from.slice(5, 7))) },
  ]
  // průběžné body za aktivitu (nad rámec odznaků)
  const activity = done.length * 20 + verified.size * 10 + withRes.length * 10 + Math.min(savedRaces.length, 30) * 2
  const points = B.filter((b) => b.ok).reduce((s, b) => s + b.pts, 0) + activity
  let li = 0
  LEVELS.forEach((l, i) => { if (points >= l[0]) li = i })
  const level = LEVELS[li], next = LEVELS[li + 1] || null
  return {
    points, badges: B, earned: B.filter((b) => b.ok).length,
    level: { n: li + 1, name: level[1], motto: level[2], from: level[0], to: next ? next[0] : null, nextName: next ? next[1] : null },
    stats: { saved: savedRaces.length, done: done.length, verified: verified.size, results: withRes.length, regions: regions.size },
    verified,
  }
}
