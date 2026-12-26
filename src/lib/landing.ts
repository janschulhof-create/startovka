// @ts-nocheck
// Přehledové stránky /zavody/<slug>/ – kraje, města, měsíce, délky a typy závodů.
// Stejná definice pro web (components/Landing.tsx) i pro statické stránky a sitemap (scripts/prerender.mjs).
const KRAJE = ['Praha', 'Středočeský', 'Jihočeský', 'Plzeňský', 'Karlovarský', 'Ústecký', 'Liberecký', 'Královéhradecký', 'Pardubický', 'Vysočina', 'Jihomoravský', 'Olomoucký', 'Zlínský', 'Moravskoslezský']
const MES = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec']
const MES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DEN = ['v neděli', 'v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek', 'v sobotu']
export const slugify = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
/** Obec bez části a upřesnění: „Praha 5-Radotín“ → Praha, „Brno – Lužánky“ → Brno */
export const townOf = (p) => { const t = String(p || '').split(' – ')[0].split(',')[0].trim(); return /^(Praha|Brno|Ostrava|Plzeň|Liberec|Olomouc|Pardubice|Zlín|Jihlava)(?=[\s-]|$)/.test(t) ? t.match(/^\S+/)[0].replace(/-.*/, '') : t }
const krajName = (k) => (k === 'Praha' ? 'Praha' : k === 'Vysočina' ? 'Kraj Vysočina' : k + ' kraj')
const krajSlug = (k) => (k === 'Praha' ? 'praha' : k === 'Vysočina' ? 'kraj-vysocina' : slugify(k) + '-kraj')
export const regionPath = (k) => '/zavody/' + krajSlug(k) + '/'
export const monthPath = (iso) => '/zavody/' + slugify(MES[+iso.slice(5, 7) - 1]) + '-' + iso.slice(0, 4) + '/'
export const monthName = (iso, en) => (en ? MES_EN : MES)[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4)
const has = (r, lo, hi) => (r.tracks || []).some((t) => t[0] >= lo && t[0] <= hi)
const dist = (a, b) => { const q = Math.PI / 180, x = Math.sin((b[0] - a[0]) * q / 2) ** 2 + Math.cos(a[0] * q) * Math.cos(b[0] * q) * Math.sin((b[1] - a[1]) * q / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)) }
const TYPY = [
  ['5-km', 'Závody na 5 km', '5 km races', 'delky', (r) => has(r, 4.5, 5.5)],
  ['10-km', 'Závody na 10 km', '10 km races', 'delky', (r) => has(r, 9.5, 10.7)],
  ['pulmaraton', 'Půlmaratony', 'Half marathons', 'delky', (r) => has(r, 20.5, 21.7)],
  ['maraton', 'Maratony', 'Marathons', 'delky', (r) => has(r, 42, 42.6)],
  ['ultramaraton', 'Ultramaratony', 'Ultramarathons', 'delky', (r) => has(r, 43, 999)],
  ['trail', 'Trailové závody', 'Trail races', 'typy', (r) => r.surface === 'trail'],
  ['beh-do-vrchu', 'Běhy do vrchu', 'Uphill races', 'typy', (r) => r.surface === 'vrch'],
  ['prekazkove-zavody', 'Překážkové závody (OCR)', 'Obstacle races', 'typy', (r) => r.surface === 'OCR'],
  ['detske-zavody', 'Dětské běžecké závody', 'Kids’ races', 'typy', (r) => !!r.kids],
]
const MIN = 5, R_KM = 20
const MESTA = { Brno: [49.195, 16.608], Ostrava: [49.835, 18.293], Plzeň: [49.747, 13.378], Liberec: [50.767, 15.056], Olomouc: [49.594, 17.251], 'České Budějovice': [48.975, 14.474], 'Hradec Králové': [50.209, 15.833], Pardubice: [50.038, 15.779], 'Ústí nad Labem': [50.661, 14.053], Zlín: [49.226, 17.667], Jihlava: [49.396, 15.591], 'Karlovy Vary': [50.231, 12.872], 'Mladá Boleslav': [50.413, 14.905], Opava: [49.938, 17.903], Turnov: [50.587, 15.157] }

/** Seznam stránek s aspoň pěti nadcházejícími závody (kraje vždy). */
export function landings(RACES, today) {
  const up = RACES.filter((r) => (r.to || r.from) >= today && !(r.user && r.reported >= 3)).sort((a, b) => a.from.localeCompare(b.from) || a.name.localeCompare(b.name, 'cs'))
  const out = []
  const add = (group, slug, h1, h1en, label, labelEn, races, force) => { if (races.length >= MIN || (force && races.length)) out.push({ group, slug, path: '/zavody/' + slug + '/', h1, h1en, label, labelEn, races }) }
  for (const k of KRAJE) add('kraje', krajSlug(k), 'Běžecké závody: ' + krajName(k), 'Running races: ' + krajName(k), krajName(k), krajName(k), up.filter((r) => r.region === k), true)
  const towns = {}
  for (const r of up) if (typeof r.lat === 'number') { const t = townOf(r.place); if (t && t !== 'Praha') (towns[t] = towns[t] || []).push(r) }
  const taken = new Set(out.map((x) => x.slug))
  // větší města mají přehled vždy, i když se závody běží spíš v okolí
  const near = (c) => up.filter((r) => typeof r.lat === 'number' && dist(c, [r.lat, r.lon]) <= R_KM)
  const cities = { ...Object.fromEntries(Object.entries(towns).filter(([, a]) => a.length >= 4).map(([t, a]) => [t, [a.map((r) => r.lat).sort((x, y) => x - y)[a.length >> 1], a.map((r) => r.lon).sort((x, y) => x - y)[a.length >> 1]]])), ...MESTA }
  for (const [t, c] of Object.entries(cities).sort((x, y) => x[0].localeCompare(y[0], 'cs'))) {
    const s = slugify(t)
    if (!taken.has(s)) add('mesta', s, 'Běžecké závody ' + t + ' a okolí', 'Running races in and around ' + t, t, t, near(c))
  }
  for (const m of [...new Set(up.map((r) => r.from.slice(0, 7)))].filter((m) => m >= today.slice(0, 7)).slice(0, 13)) { const n = monthName(m, false); add('mesice', monthPath(m).split('/')[2], 'Běžecké závody ' + n, 'Running races ' + monthName(m, true), n[0].toUpperCase() + n.slice(1), monthName(m, true), up.filter((r) => r.from.slice(0, 7) === m)) }
  for (const [s, h, en, g, f] of TYPY) add(g, s, h, en, h.replace('Závody na ', ''), en, up.filter(f))
  return out
}
export const GROUPS = [['kraje', 'Podle kraje', 'By region'], ['mesta', 'Podle města', 'By town'], ['mesice', 'Podle měsíce', 'By month'], ['delky', 'Podle délky', 'By distance'], ['typy', 'Podle typu', 'By type']]

const zav = (n) => n + (n === 1 ? ' nadcházející závod' : n < 5 ? ' nadcházející závody' : ' nadcházejících závodů')
/** Úvodní věty složené z dat. */
export function introOf(p, en = false) {
  const a = p.races, f = a[0], d = new Date(f.from + 'T12:00:00'), y = f.from.slice(0, 4)
  if (en) return 'There ' + (a.length === 1 ? 'is 1 upcoming race' : 'are ' + a.length + ' upcoming races') + ' in the calendar' + (p.group === 'mesta' ? ' within ' + R_KM + ' km' : '') + '. The next one is ' + f.name + ' on ' + d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + ' (' + f.place.split(' – ')[0] + '). Each race has its date, distances, map, navigation and a link to registration.'
  const trail = a.filter((r) => r.surface === 'trail').length, half = a.filter((r) => has(r, 20.5, 21.7)).length, kids = a.filter((r) => r.kids).length
  const co = [p.slug !== 'trail' && trail >= 2 ? trail + '× trail' : '', p.slug !== 'pulmaraton' && half >= 2 ? half + '× půlmaraton' : '', p.slug !== 'detske-zavody' && kids >= 2 ? kids + '× s dětskými závody' : ''].filter(Boolean)
  return 'V kalendáři ' + (a.length > 1 && a.length < 5 ? 'jsou ' : 'je ') + zav(a.length) + (p.group === 'mesta' ? ' v okruhu ' + R_KM + ' km' : '') + (co.length ? ', z toho ' + co.join(', ') : '') + '. Nejbližší je ' + f.name + ' ' + DEN[d.getDay()] + ' ' + d.getDate() + '. ' + (d.getMonth() + 1) + '. ' + y + ' (' + f.place.split(' – ')[0] + '). U každého závodu najdeš termín, tratě, mapu, navigaci a odkaz na přihlášku.'
}
