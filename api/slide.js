// Rundar – generátor grafiky na sociální sítě (1080×1350 JPEG) z dat v tabulce social_posts.
// Použití: /api/slide?id=<social_posts.id>&i=<číslo snímku od 1>   (alias /social-img/<id>/<i>.jpg)
// Pro náhled bez databáze: /api/slide?spec=<URL-encoded JSON jednoho snímku>&i=1&n=1
// Široký obrázek pro blog / náhled odkazu (1200×630) z 1. snímku: /social-img/<id>/cover.jpg
// Příběh 1080×1920 ze snímku i: /social-img/<id>/s<i>.jpg (u závodu volitelně pole ig = účet pořadatele, storyCta = text výzvy)
// Typy snímků: cover {kicker,title,accent,sub} · race {n,day,name,place,tag,chips[],hook} · list {title,rows:[[název,popis]]} · cta {title,accent,sub,url} · text {kicker,title,body}
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'
import jpeg from 'jpeg-js'

const W = 1080, H = 1350
const C = { bg: '#15171A', card: '#22252A', chip: '#26292E', or: '#C2410C', or2: '#FB8A4C', mute: '#9AA0A8', soft: '#C9CCD1', peach: '#FFD9C2', tagbg: '#7C2D12' }
const MARK = '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9"/><path d="M16.5 12a4.5 4.5 0 1 1-4.5-4.5"/><path d="M12 12l6.4-6.4"/><circle cx="12" cy="12" r="1.3" fill="#fff" stroke="none"/><circle cx="18.6" cy="5.4" r="1.6" fill="#fff" stroke="none"/></svg>'
const MARK_SRC = 'data:image/svg+xml;base64,' + Buffer.from(MARK).toString('base64')

let FONTS = null
async function fonts(origin) {
  if (FONTS) return FONTS
  const f = async (file, name, weight) => ({ name, weight, style: 'normal', data: await fetch(origin + '/fonts/' + file).then((r) => { if (!r.ok) throw new Error('font ' + file); return r.arrayBuffer() }) })
  FONTS = await Promise.all([
    f('inter-latin-400-normal.woff', 'Inter', 400), f('inter-latin-ext-400-normal.woff', 'InterX', 400),
    f('inter-latin-600-normal.woff', 'Inter', 600), f('inter-latin-ext-600-normal.woff', 'InterX', 600),
    f('space-grotesk-latin-700-normal.woff', 'SG', 700), f('space-grotesk-latin-ext-700-normal.woff', 'SGX', 700),
  ])
  return FONTS
}

const h = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter((x) => x !== null && x !== undefined && x !== false) } })
const txt = (style, s) => h('div', style, String(s ?? ''))
const logo = () => h('div', { alignItems: 'center', gap: 14 },
  h('div', { width: 56, height: 56, borderRadius: 14, background: C.or, alignItems: 'center', justifyContent: 'center' }, { type: 'img', props: { src: MARK_SRC, width: 34, height: 34 } }),
  txt({ fontFamily: 'SG, SGX', fontWeight: 700, fontSize: 36, color: '#fff' }, 'Rundar'))
const chip = (s, hot) => txt({ background: hot ? C.tagbg : C.chip, color: hot ? C.peach : '#fff', borderRadius: 12, padding: '10px 18px', fontSize: 28, fontWeight: 600, marginRight: 10, marginBottom: 10 }, s)
const foot = (left, i, n) => h('div', { position: 'absolute', left: 70, right: 70, bottom: 46, justifyContent: 'space-between', fontSize: 24, color: C.mute },
  txt({}, left || 'www.rundar.run'), n > 1 ? txt({}, i + ' / ' + n) : null)

function bodyOf(s, story) {
  const z = (v) => (story ? Math.round(v * 1.2) : v) // v příběhu větší písmo
  const t = s.type || 'cover'
  let body
  if (t === 'cover') body = h('div', { flexDirection: 'column', padding: 70, width: W },
    logo(),
    txt({ fontSize: z(34), color: C.or2, fontWeight: 600, marginTop: 170, marginBottom: 14 }, s.kicker || ''),
    h('div', { flexDirection: 'column', fontFamily: 'SG, SGX', fontWeight: 700, fontSize: z(s.size || 128), lineHeight: 0.95, color: '#fff', letterSpacing: -3 },
      ...(s.title || '').split('\n').map((l) => txt({}, l)), s.accent ? txt({ color: C.or2 }, s.accent) : null),
    s.sub ? txt({ fontSize: z(36), color: C.soft, marginTop: 36, lineHeight: 1.3, maxWidth: 900 }, s.sub) : null)
  else if (t === 'race') body = h('div', { flexDirection: 'column', padding: 70, width: W },
    logo(),
    h('div', { alignItems: 'flex-end', gap: 24, marginTop: 90 }, s.n ? txt({ fontFamily: 'SG, SGX', fontWeight: 700, fontSize: z(150), color: C.or2, lineHeight: 0.8 }, s.n) : null, txt({ fontSize: z(34), fontWeight: 600, color: '#fff', letterSpacing: 1 }, s.day || '')),
    txt({ fontFamily: 'SG, SGX', fontWeight: 700, fontSize: z((s.name || '').length > 26 ? 70 : 84), lineHeight: 1, color: '#fff', marginTop: 34, marginBottom: 14, letterSpacing: -1 }, s.name),
    txt({ fontSize: z(32), color: C.soft, marginBottom: story && s.ig ? 8 : 28 }, s.place || ''),
    story && s.ig ? txt({ fontSize: z(30), color: C.or2, fontWeight: 600, marginBottom: 28 }, '@' + String(s.ig).replace(/^@/, '')) : null,
    h('div', { flexWrap: 'wrap' }, s.tag ? chip(s.tag, true) : null, ...(s.chips || []).map((c) => chip(c))),
    s.hook ? txt({ fontSize: z(34), lineHeight: 1.4, color: '#fff', marginTop: 26, maxWidth: 900 }, s.hook) : null)
  else if (t === 'list') body = h('div', { flexDirection: 'column', padding: 70, width: W },
    logo(),
    txt({ fontFamily: 'SG, SGX', fontWeight: 700, fontSize: z(60), color: '#fff', marginTop: 40, marginBottom: 28 }, s.title || ''),
    ...(s.rows || []).slice(0, 7).map((r) => h('div', { flexDirection: 'column', background: C.card, borderRadius: 20, padding: '20px 26px', marginBottom: 14 },
      txt({ fontFamily: 'SG, SGX', fontWeight: 700, fontSize: z(32), color: '#fff' }, r[0]), r[1] ? txt({ fontSize: z(24), color: C.soft, marginTop: 6 }, r[1]) : null)))
  else if (t === 'text') body = h('div', { flexDirection: 'column', padding: 70, width: W },
    logo(),
    s.kicker ? txt({ fontSize: z(34), color: C.or2, fontWeight: 600, marginTop: 120, marginBottom: 14 }, s.kicker) : h('div', { marginTop: 120 }),
    txt({ fontFamily: 'SG, SGX', fontWeight: 700, fontSize: z(76), lineHeight: 1.02, color: '#fff', letterSpacing: -1, marginBottom: 30 }, s.title || ''),
    txt({ fontSize: z(36), lineHeight: 1.45, color: C.soft, maxWidth: 920 }, s.body || ''))
  else body = h('div', { flexDirection: 'column', padding: 70, width: W },
    logo(),
    h('div', { flexDirection: 'column', fontFamily: 'SG, SGX', fontWeight: 700, fontSize: z(100), lineHeight: 1, color: '#fff', marginTop: 170, letterSpacing: -2 },
      ...(s.title || '').split('\n').map((l) => txt({}, l)), s.accent ? txt({ color: C.or2 }, s.accent) : null),
    s.sub ? txt({ fontSize: z(36), color: C.soft, lineHeight: 1.35, marginTop: 34, marginBottom: 44, maxWidth: 880 }, s.sub) : h('div', { marginTop: 44 }),
    h('div', {}, txt({ background: C.or, borderRadius: 22, padding: '26px 40px', fontFamily: 'SG, SGX', fontWeight: 700, fontSize: z(52), color: '#fff' }, s.url || 'www.rundar.run')))
  return body
}

function slide(s, i, n) {
  return h('div', { width: W, height: H, background: C.bg, color: '#fff', fontFamily: 'Inter, InterX', position: 'relative' }, bodyOf(s, false), foot(s.foot, i, n))
}

// Příběh (Instagram/Facebook Stories) 1080×1920 – stejný obsah jako snímek, nahoře i dole volné místo
// pro lištu Instagramu a odkaz (link sticker). Dole výzva: s.storyCta, jinak podle typu snímku.
const SH = 1920
function story(s) {
  const t = s.type || 'cover'
  const cta = s.storyCta || (t === 'race' ? 'Detail závodu na Rundaru' : 'Celý výběr na rundar.run')
  return h('div', { width: W, height: SH, background: C.bg, color: '#fff', fontFamily: 'Inter, InterX', position: 'relative', flexDirection: 'column' },
    h('div', { position: 'absolute', left: 0, top: 230, width: W, height: 1270, flexDirection: 'column', justifyContent: 'center' }, bodyOf(s, true)),
    h('div', { position: 'absolute', left: 70, right: 70, bottom: 400, justifyContent: 'center' },
      txt({ border: '3px solid ' + C.or2, color: '#fff', borderRadius: 999, padding: '18px 34px', fontSize: 32, fontWeight: 600 }, cta + (s.noArrow ? '' : ' ↓'))))
}
export async function renderStory(spec, origin) {
  const svg = await satori(story(spec), { width: W, height: SH, fonts: await fonts(origin) })
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render()
  return jpeg.encode({ data: png.pixels, width: png.width, height: png.height }, 88).data
}

// Široká obálka 1200×630 (blog, náhled odkazu) – stejný obsah jako titulní snímek, rozvržení na šířku
const WW = 1200, WH = 630
function wide(s) {
  const lines = (s.title || s.name || '').split('\n').filter(Boolean)
  const count = lines.length + (s.accent ? 1 : 0)
  const size = count >= 3 ? 76 : count === 2 ? 92 : 104
  return h('div', { width: WW, height: WH, background: C.bg, color: '#fff', fontFamily: 'Inter, InterX', position: 'relative', flexDirection: 'column', padding: '56px 64px' },
    logo(),
    h('div', { flexDirection: 'column', marginTop: 'auto', marginBottom: 'auto' },
      s.kicker ? txt({ fontSize: 28, color: C.or2, fontWeight: 600, marginBottom: 12 }, s.kicker) : null,
      h('div', { flexDirection: 'column', fontFamily: 'SG, SGX', fontWeight: 700, fontSize: size, lineHeight: 0.98, color: '#fff', letterSpacing: -2 },
        ...lines.map((l) => txt({}, l)), s.accent ? txt({ color: C.or2 }, s.accent) : null),
      s.sub ? txt({ fontSize: 28, color: C.soft, marginTop: 22, lineHeight: 1.3, maxWidth: 1000 }, s.sub) : null),
    h('div', { position: 'absolute', right: 64, bottom: 44, fontSize: 22, color: C.mute }, txt({}, 'www.rundar.run')))
}
export async function renderWide(spec, origin) {
  const svg = await satori(wide(spec), { width: WW, height: WH, fonts: await fonts(origin) })
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: WW } }).render()
  return jpeg.encode({ data: png.pixels, width: png.width, height: png.height }, 88).data
}

export async function render(spec, i, n, origin) {
  const svg = await satori(slide(spec, i, n), { width: W, height: H, fonts: await fonts(origin) })
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render()
  return jpeg.encode({ data: png.pixels, width: png.width, height: png.height }, 88).data
}

export default async function handler(req, res) {
  try {
    const q = req.query || {}
    const origin = 'https://' + (req.headers['x-forwarded-host'] || req.headers.host || 'www.rundar.run')
    let slides
    if (q.spec) slides = [JSON.parse(String(q.spec))]
    else {
      const SB = process.env.VITE_SUPABASE_URL, K = process.env.VITE_SUPABASE_ANON_KEY
      const r = await fetch(SB + '/rest/v1/social_posts?select=slides&id=eq.' + encodeURIComponent(String(q.id || '')), { headers: { apikey: K, Authorization: 'Bearer ' + K } })
      const rows = r.ok ? await r.json() : []
      if (!rows.length) return res.status(404).send('Nenalezeno')
      slides = rows[0].slides
    }
    if (String(q.i) === 'cover') {
      const buf = await renderWide(slides[0], origin)
      res.setHeader('Content-Type', 'image/jpeg')
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800')
      return res.status(200).send(Buffer.from(buf))
    }
    const si = String(q.i || '').match(/^s(\d+)$/)
    if (si) {
      const k = Math.max(1, Math.min(slides.length, parseInt(si[1]) || 1))
      const buf = await renderStory(slides[k - 1], origin)
      res.setHeader('Content-Type', 'image/jpeg')
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800')
      return res.status(200).send(Buffer.from(buf))
    }
    const i = Math.max(1, Math.min(slides.length, parseInt(String(q.i || '1').replace(/\D/g, '')) || 1))
    const buf = await render(slides[i - 1], i, q.spec ? 1 : slides.length, origin)
    res.setHeader('Content-Type', 'image/jpeg')
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800')
    res.status(200).send(Buffer.from(buf))
  } catch (e) {
    res.status(500).send('Chyba: ' + (e && e.message))
  }
}
