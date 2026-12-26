// @ts-nocheck
// Vlastní krátký popis závodu složený jen z faktů (datum, místo, tratě, start…). Žádné texty z cizích webů nepřebíráme.
// Používá ho stránka závodu i scripts/prerender.mjs (Google, náhledy odkazů).
const DEN = ['v neděli', 'v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek', 'v sobotu']
const MES = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince']
const SURF = {
  cs: { silnice: 'Běží se převážně po silnici.', trail: 'Běží se převážně terénem.', smiseny: 'Povrch je smíšený.', vrch: 'Jde o běh do vrchu.', OCR: 'Jde o překážkový závod.' },
  en: { silnice: 'It is run mostly on roads.', trail: 'It is run mostly off-road.', smiseny: 'The surface is mixed.', vrch: 'It is an uphill race.', OCR: 'It is an obstacle race.' },
}
const day = (iso) => new Date(iso + 'T12:00:00')
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return '' } }
const list = (a, and) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + and + a[a.length - 1])

export function describeRace(r, region, lang = 'cs') {
  const en = lang === 'en', d = day(r.from), d2 = r.to && r.to !== r.from ? day(r.to) : null, s = []
  const nf = (v) => (en ? String(v) : String(v).replace('.', ','))
  const kms = [...new Set((r.tracks || []).map((t) => t[0]))].sort((a, b) => a - b)
  if (en) {
    const f = (x) => x.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    s.push(r.name + ': ' + (d2 ? f(d) + ' – ' + f(d2) : d.toLocaleDateString('en-GB', { weekday: 'long' }) + ' ' + f(d)) + ', ' + r.place + ' (' + region + ').')
  } else {
    const f = (x, y) => x.getDate() + '. ' + MES[x.getMonth()] + (y ? ' ' + x.getFullYear() : '')
    const past = (r.to || r.from) < new Date().toISOString().slice(0, 10)
    s.push(r.name + (past ? ' – ročník ' + d.getFullYear() + ' už proběhl ' : ' se běží ') + (d2 ? 'od ' + f(d, d.getFullYear() !== d2.getFullYear()) + ' do ' + f(d2, true) : DEN[d.getDay()] + ' ' + f(d, true)) + '. Místo: ' + r.place + ' (' + region + ').')
  }
  if (kms.length) {
    const l = list(kms.map(nf), en ? ' and ' : ' a ') + ' km'
    s.push(kms.length === 1 ? (en ? 'The course is ' + l + ' long.' : 'Trať měří ' + l + '.') : (en ? 'Choose from ' + l + '.' : 'Na výběr jsou tratě ' + l + '.'))
    const up = Math.max(0, ...r.tracks.map((t) => t[1] || 0))
    if (up >= 50) s.push(en ? 'Elevation gain is up to ' + up + ' m.' : 'Převýšení je až ' + up + ' m.')
  }
  if (SURF[en ? 'en' : 'cs'][r.surface]) s.push(SURF[en ? 'en' : 'cs'][r.surface])
  if (r.start) s.push(en ? 'It starts at ' + r.start + '.' : 'Start je v ' + r.start + '.')
  if (r.kids) s.push(en ? 'There are kids’ races too.' : 'Součástí jsou i dětské závody.')
  if (r.series) s.push(en ? 'Part of the ' + r.series + ' series.' : 'Závod patří do série ' + r.series + '.')
  const web = r.webOwn && r.web ? host(r.web) : ''
  s.push(web ? (en ? 'Details from the organiser: ' + web + '.' : 'Podrobnosti od pořadatele najdeš na ' + web + '.') : (en ? 'Check the details with the organiser before you go.' : 'Podrobnosti si před závodem ověř u pořadatele.'))
  return s.join(' ')
}
