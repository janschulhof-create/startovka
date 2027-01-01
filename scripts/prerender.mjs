// Po buildu vytvoří statickou stránku pro každý závod (náhled ve Facebooku/WhatsAppu, Google),
// sitemap.xml a robots.txt. Spouští se automaticky v `npm run build`.
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'

const SITE = (process.env.SITE_URL || 'https://www.rundar.run').replace(/\/$/, '')
const DIST = 'dist'
const tmp = path.join('node_modules', '.cache', 'races.prerender.mjs')
fs.mkdirSync(path.dirname(tmp), { recursive: true })
await build({ entryPoints: ['src/data/races.ts'], bundle: true, format: 'esm', platform: 'node', outfile: tmp, loader: { '.json': 'json' }, logLevel: 'silent' })
globalThis.localStorage = { getItem: () => null, setItem() {} }
try { Object.defineProperty(globalThis, 'navigator', { value: { language: 'cs' }, configurable: true }) } catch { /* ignore */ }
globalThis.document = { documentElement: {} }
const { RACES, SURFLAB, regionLabel } = await import(path.resolve(tmp) + '?t=' + Date.now())
// živé závody z databáze (noční synchronizace) – stejná logika jako v aplikaci
const tmpF = path.join('node_modules', '.cache', 'feed.prerender.mjs')
await build({ entryPoints: ['src/lib/feed.ts'], bundle: true, format: 'esm', platform: 'node', outfile: tmpF, logLevel: 'silent' })
const { applyFeed } = await import(path.resolve(tmpF) + '?t=' + Date.now())
const SB = process.env.VITE_SUPABASE_URL, SBK = process.env.VITE_SUPABASE_ANON_KEY
if (SB && SBK) {
  try {
    const r = await fetch(SB + '/rest/v1/race_feed?select=id,data&limit=5000', { headers: { apikey: SBK, Authorization: 'Bearer ' + SBK } })
    const rows = r.ok ? await r.json() : []
    console.log('prerender: race_feed ' + rows.length + ' řádků, změn ' + applyFeed(RACES, rows))
  } catch (e) { console.log('prerender: race_feed nedostupné – ' + e.message) }
}
const tmpB = path.join('node_modules', '.cache', 'blog.prerender.mjs')
await build({ entryPoints: ['src/data/blog.ts'], bundle: true, format: 'esm', platform: 'node', outfile: tmpB, logLevel: 'silent' })
const { POSTS, fmtDate, mergePosts } = await import(path.resolve(tmpB) + '?t=' + Date.now())
if (SB && SBK) {
  try {
    const r = await fetch(SB + '/rest/v1/blog_posts?select=*&status=eq.published&limit=500', { headers: { apikey: SBK, Authorization: 'Bearer ' + SBK } })
    console.log('prerender: blog_posts ' + mergePosts(r.ok ? await r.json() : []))
  } catch (e) { console.log('prerender: blog_posts nedostupné – ' + e.message) }
}

const tpl = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const MON = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince']
const fmt = (iso) => { const d = new Date(iso + 'T12:00:00'); return d.getDate() + '. ' + MON[d.getMonth()] + ' ' + d.getFullYear() }
const km = (r) => r.tracks.map((t) => String(t[0]).replace('.', ',') + ' km').join(', ')

function page(urlPath, title, desc, body, extraHead = '', img = '') {
  let h = tpl
  if (img) h = h.replace(/(<meta (?:property|name)="(?:og|twitter):image" content=")[^"]*"/g, '$1' + SITE + img + '"')
  h = h.replace(/<title>[\s\S]*?<\/title>/, '<title>' + esc(title) + '</title>')
  h = h.replace(/<meta name="description"[^>]*>/, '<meta name="description" content="' + esc(desc) + '" />')
  h = h.replace(/<meta property="og:title"[^>]*>/, '<meta property="og:title" content="' + esc(title) + '" />')
  h = h.replace(/<meta property="og:description"[^>]*>/, '<meta property="og:description" content="' + esc(desc) + '" />')
  h = h.replace(/<meta property="og:url"[^>]*>/, '<meta property="og:url" content="' + SITE + urlPath + '" />')
  h = h.replace(/<link rel="canonical"[^>]*>/, '<link rel="canonical" href="' + SITE + urlPath + '" />')
  h = h.replace(/\s*<link rel="preload" data-home[^>]*>/, '') // fotka TOP závodu jen pro úvodní stránku
  h = h.replace('</head>', extraHead + '</head>')
  h = h.replace('<div id="root"></div>', '<div id="root">' + body + '</div>')
  const dir = path.join(DIST, urlPath)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), h)
}

const today = new Date().toISOString().slice(0, 10)
// začátek závodu ve formátu ISO 8601 s časovou zónou Prahy (letní čas +02:00, jinak +01:00)
function pragueOffset(d) {
  const y = +d.slice(0, 4), lastSun = (m) => { const x = new Date(Date.UTC(y, m + 1, 0)); return x.getUTCDate() - x.getUTCDay() }
  const md = d.slice(5)
  const a = String(3).padStart(2, '0') + '-' + String(lastSun(2)).padStart(2, '0'), b = '10-' + String(lastSun(9)).padStart(2, '0')
  return md >= a && md < b ? '+02:00' : '+01:00'
}
function isoStart(d, t) {
  const m = String(t || '').match(/^(\d{1,2})[:.](\d{2})/)
  return m ? d + 'T' + m[1].padStart(2, '0') + ':' + m[2] + ':00' + pragueOffset(d) : d
}
const FEAT_IMG = { 'rl-palestra-kbelska-10': '/featured/kbelska-10.jpg', 'rl-poricanske-jelito': '/featured/poricanske-jelito.jpg', 'cb-zimni-beh-na-blanik-2027': '/featured/zimni-beh-na-blanik.jpg', 'js-winter-skyrace': '/featured/jested-winter-skyrace.jpg', 't3-trailova-zavist-klubovna-tj-sokol-zvole-hlavni-197-252-45-zv-2026-12-13': '/featured/trailova-zavist.jpg', 'cb-silvestrovsky-beh-okolo-3-prehrad-2026': '/featured/silvestr-3-prehrady.jpg' }
// vlastní popisy závodů složené z údajů (stejné jako na stránce závodu)
const tmpD = path.join('node_modules', '.cache', 'describe.prerender.mjs')
await build({ entryPoints: ['src/lib/describe.ts'], bundle: true, format: 'esm', platform: 'node', outfile: tmpD, logLevel: 'silent' })
const { describeRace } = await import(path.resolve(tmpD) + '?t=' + Date.now())
const short = (t, n = 155) => (t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '') + '…')
const urls = [SITE + '/']
let n = 0
for (const r of RACES) {
  const p = '/zavod/' + r.id + '/'
  const when = fmt(r.from) + (r.to ? ' – ' + fmt(r.to) : '')
  const title = r.name + ' – ' + when + ', ' + r.place + ' | Rundar'
  const info = describeRace(r, regionLabel(r.region))
  const desc = 'Běžecký závod ' + r.name + ' ' + when + ' (' + r.place + ', ' + regionLabel(r.region) + ')' + (r.tracks.length ? '. Tratě: ' + km(r) : '') + '. Přihláška, navigace a výsledky na Rundaru.'
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return '' } }
  const orgName = r.organizer || (r.webOwn && host(r.web)) || ''
  const fee = String(r.fee || '')
  const price = /zdarma/i.test(fee) && !/\d/.test(fee) ? 0 : (fee.match(/(\d+)\s*(?:–|-|Kč)/) || [])[1]
  const regUrl = r.links && r.links.reg ? r.links.reg[1] : (r.webOwn ? r.web : '')
  const ld = {
    '@context': 'https://schema.org', '@type': 'SportsEvent', name: r.name, sport: 'Running',
    startDate: isoStart(r.from, r.start), endDate: r.to || r.from,
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: r.place, address: { '@type': 'PostalAddress', addressLocality: r.place.split(' – ')[0], addressRegion: regionLabel(r.region), addressCountry: 'CZ' }, geo: { '@type': 'GeoCoordinates', latitude: r.lat, longitude: r.lon } },
    image: [SITE + (FEAT_IMG[r.id] || '/og.png')],
    url: SITE + p, description: info ? short(info, 500) : desc, ...(r.webOwn ? { sameAs: r.web } : {}),
    ...(orgName ? { organizer: { '@type': 'Organization', name: orgName, ...(r.webOwn ? { url: r.web } : {}) } } : {}),
    ...(regUrl ? { offers: { '@type': 'Offer', url: regUrl, ...(price !== undefined ? { price: String(price), priceCurrency: 'CZK' } : {}) } } : {}),
  }
  const body = '<main style="font-family:sans-serif;max-width:720px;margin:40px auto;padding:0 16px"><p><a href="/">Rundar</a></p><h1>' + esc(r.name) + '</h1>' + (info ? '<p>' + esc(info) + '</p>' : '') + '<p>' + esc(when) + ' · ' + esc(r.place) + ', ' + esc(regionLabel(r.region)) + '</p>' + (r.tracks.length ? '<p>Tratě: ' + esc(km(r)) + ' · ' + esc(SURFLAB[r.surface] || '') + '</p>' : '') + (r.start ? '<p>Start ' + esc(r.start) + '</p>' : '') + (r.web ? '<p><a href="' + esc(r.web) + '" rel="nofollow noopener">Web závodu</a></p>' : '') + '</main>'
  page(p, title, desc, body, '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>')
  if ((r.to || r.from) >= today) urls.push(SITE + p)
  n++
}
// přehledy podle kraje, města, měsíce, délky a typu
const tmpL = path.join('node_modules', '.cache', 'landing.prerender.mjs')
await build({ entryPoints: ['src/lib/landing.ts'], bundle: true, format: 'esm', platform: 'node', outfile: tmpL, logLevel: 'silent' })
const { landings, introOf, GROUPS, regionPath, monthPath, monthName } = await import(path.resolve(tmpL) + '?t=' + Date.now())
const LAND = landings(RACES, today)
{
  const wrap = (b) => '<main style="font-family:sans-serif;max-width:760px;margin:40px auto;padding:0 16px"><p><a href="/">Rundar</a> · <a href="/zavody/">Přehledy závodů</a></p>' + b + '</main>'
  const nav = (not) => GROUPS.map(([g, cs]) => { const l = LAND.filter((x) => x.group === g && x !== not); return l.length ? '<h2>' + cs + '</h2><p>' + l.map((x) => '<a href="' + x.path + '">' + esc(x.label) + '</a> (' + x.races.length + ')').join(' · ') + '</p>' : '' }).join('')
  page('/zavody/', 'Běžecké závody podle kraje, města a měsíce | Rundar', 'Přehled běžeckých závodů v Česku podle krajů, měst, měsíců a délky tratí. Termíny, tratě, mapa a odkazy na přihlášky.', wrap('<h1>Běžecké závody podle kraje, města a měsíce</h1>' + nav(null)))
  urls.push(SITE + '/zavody/')
  for (const l of LAND) {
    const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: l.h1, numberOfItems: l.races.length, itemListElement: l.races.slice(0, 50).map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + '/zavod/' + r.id + '/', name: r.name })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Rundar', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Přehledy závodů', item: SITE + '/zavody/' }, { '@type': 'ListItem', position: 3, name: l.h1, item: SITE + l.path }] }]
    const y0 = l.races[0].from.slice(0, 4), y1 = l.races[l.races.length - 1].from.slice(0, 4)
    page(l.path, l.h1 + (l.group === 'mesice' ? '' : ' ' + (y0 === y1 ? y0 : y0 + '–' + y1)) + ' – termíny a přihlášky | Rundar', short(introOf(l), 158),
      wrap('<h1>' + esc(l.h1) + '</h1><p>' + esc(introOf(l)) + '</p><ul>' + l.races.map((r) => '<li>' + esc(fmt(r.from)) + ' – <a href="/zavod/' + r.id + '/">' + esc(r.name) + '</a>, ' + esc(r.place) + (r.tracks.length ? ' (' + esc(km(r)) + ')' : '') + '</li>').join('') + '</ul>' + nav(l)),
      '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>')
    urls.push(SITE + l.path)
  }
  console.log('prerender: přehledů ' + LAND.length)
}
const STATIC = [
  ['/o-projektu/', 'O projektu a zdroje dat | Rundar', 'Odkud Rundar bere závody, jak funguje a kdo za ním stojí.'],
  ['/ochrana-udaju/', 'Ochrana osobních údajů | Rundar', 'Jak Rundar nakládá s osobními údaji (GDPR).'],
  ['/podminky/', 'Podmínky používání | Rundar', 'Podmínky používání webu Rundar.'],
]
STATIC.push(['/navody/', 'Návody: jak zapsat a přidat výsledky | Rundar', 'Jak si na Rundaru zapsat vlastní čas ze závodu a jak přidat výsledky celého závodu. Krok za krokem s obrázky.',
  '<main style="font-family:sans-serif;max-width:760px;margin:40px auto;padding:0 16px"><p><a href="/">Rundar</a></p><h1>Návody</h1><h2>Zapiš si svůj výsledek</h2><ol><li>Přihlas se a dej závodu srdíčko.</li><li>Po závodě vyplň trať a čas.</li><li>Výsledek najdeš v Můj profil, vidíš ho jen ty.</li></ol><h2>Přidej výsledky celého závodu</h2><ol><li>V záložce Výsledky otevři doběhnutý závod a klepni na „+ Přidat výsledky závodu“. V den závodu ho najdeš ještě v Kalendáři.</li><li>Vlož odkaz na stránku s výsledky a odešli.</li><li>Odkaz ověříme, u závodu bude obvykle do dvou dnů.</li></ol></main>'])
for (const [p, t, d, b] of STATIC) { page(p, t, d, b || ''); urls.push(SITE + p) }
// blog
const posts = [...POSTS].sort((a, b) => b.date.localeCompare(a.date))
page('/blog/', 'Blog – tipy na běžecké závody | Rundar', 'Tipy na běžecké závody, výběry podle regionu a sezóny a novinky z Rundaru.',
  '<main style="font-family:sans-serif;max-width:760px;margin:40px auto;padding:0 16px"><p><a href="/">Rundar</a></p><h1>Blog</h1>' + posts.map((p) => '<article><h2><a href="/blog/' + p.slug + '/">' + esc(p.title) + '</a></h2><p>' + esc(p.perex) + '</p></article>').join('') + '</main>')
urls.push(SITE + '/blog/')
for (const p of posts) {
  const u = '/blog/' + p.slug + '/'
  const ld = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.perex, datePublished: p.date, image: SITE + p.cover, url: SITE + u, inLanguage: 'cs', author: { '@type': 'Organization', name: 'Rundar' }, publisher: { '@type': 'Organization', name: 'Rundar', logo: { '@type': 'ImageObject', url: SITE + '/icon-512.png' } } }
  let h = '<main style="font-family:sans-serif;max-width:760px;margin:40px auto;padding:0 16px"><p><a href="/blog/">Rundar – blog</a></p><h1>' + esc(p.title) + '</h1><p>' + esc(fmtDate(p.date)) + '</p><p>' + esc(p.perex) + '</p>' + p.html + '</main>'
  page(u, p.title + ' | Rundar', p.perex, h, '<meta property="article:published_time" content="' + p.date + '" /><script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>', p.cover)
  urls.push(SITE + u)
}
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => '  <url><loc>' + u + '</loc></url>').join('\n') + '\n</urlset>\n')
// veřejný přehled nadcházejících závodů (pro automatickou tvorbu obsahu)
fs.writeFileSync(path.join(DIST, 'races.json'), JSON.stringify(RACES.filter((r) => (r.to || r.from) >= today && !(r.user && r.reported >= 3)).map((r) => ({ id: r.id, name: r.name, from: r.from, to: r.to, place: r.place, region: r.region, lat: r.lat, lon: r.lon, surface: r.surface, km: r.tracks.map((t) => t[0]), start: r.start, series: r.series || undefined, web: r.web || undefined, status: r.status, cas: ((r.src || []).find((x) => /ceskybeh\.cz\/zavody\//.test(x[1])) || [])[1] || undefined }))))
// místa → souřadnice (pro noční synchronizaci: nové závody ve známých obcích nepotřebují geokódování)
{ const P = {}; const key = (x) => String(x).split(' – ')[0].split(',')[0].trim().toLowerCase()
  for (const r of RACES) { if (typeof r.lat !== 'number') continue; const k = key(r.place); if (k && !P[k]) P[k] = [r.lat, r.lon] }
  fs.writeFileSync(path.join(DIST, 'places.json'), JSON.stringify(P)) }
fs.writeFileSync(path.join(DIST, 'robots.txt'), 'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ' + SITE + '/sitemap.xml\n')
console.log('prerender: ' + n + ' závodů, sitemap ' + urls.length + ' adres')
// úvodní stránka: přednačíst fotku první aktuální TOP karty (po skončení závodu se posune na další)
{
  const src = fs.readFileSync('src/components/Featured.tsx', 'utf8')
  const block = src.slice(src.indexOf('export const FEATURED'), src.indexOf('export const RECOMMENDED'))
  const items = [...block.matchAll(/\{ id: '([^']+)'[^\n]*/g)].map((m) => ({ id: m[1], img: (m[0].match(/img: '([^']+)'/) || [])[1] }))
  const byId = new Map(RACES.map((r) => [r.id, r]))
  const first = items.find((f) => { const r = byId.get(f.id); return r && (r.to || r.from) >= today })
  const ip = path.join(DIST, 'index.html')
  let h = fs.readFileSync(ip, 'utf8')
  if (first && first.img) {
    const b = first.img.replace('.jpg', '')
    h = h.replace(/<link rel="preload" data-home[^>]*>/, `<link rel="preload" data-home as="image" href="${b}-800.webp" imagesrcset="${b}-480.webp 480w, ${b}-800.webp 800w" imagesizes="(max-width: 700px) 85vw, 400px" fetchpriority="high" />`)
  } else h = h.replace(/\s*<link rel="preload" data-home[^>]*>/, '')
  fs.writeFileSync(ip, h)
  console.log('prerender: přednačtení TOP fotky – ' + (first ? first.id : 'žádná'))
}
