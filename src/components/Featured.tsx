// @ts-nocheck
// Doporučené závody – 3 karty s fotkou nad kalendářem. Po skončení závodu nastoupí další v pořadí.
import { tr } from '../lib/i18n'
import { fmtKm } from '../data/races'

// Pořadí = priorita. Fotky dodané pořadateli leží v public/featured/. Volitelně credit/lic/src pro uvedení autora.
export const FEATURED = [
  { id: 'js-winter-skyrace', hook: 'Zimní skyrace přes vrchol Ještědu', img: '/featured/jested-winter-skyrace.jpg', pos: '50% 35%' },
  { id: 't3-trailova-zavist-klubovna-tj-sokol-zvole-hlavni-197-252-45-zv-2026-12-13', name: 'Trailová Závist', place: 'Zvole u Prahy', hook: 'Zimní trail jižně od Prahy', img: '/featured/trailova-zavist.jpg', pos: '50% 62%' },
  { id: 'cb-silvestrovsky-beh-okolo-3-prehrad-2026', name: 'Silvestrovský běh okolo 3 přehrad', place: 'Jablonec nad Nisou', hook: 'Silvestrovská pětka kolem jabloneckých přehrad', img: '/featured/silvestr-3-prehrady.jpg', pos: '50% 45%' },
]

// Odznak „Doporučujeme“ v seznamu: horní trojice + ruční výběr zajímavých závodů (pestrý mix termínů, krajů a typů)
export const RECOMMENDED = new Set([...FEATURED.map((f) => f.id),
  // 4.–5. 12.
  't3-prazska-stovka-praha-kraj-hlavni-mesto-praha-2026-12-04', 'rl-mikulassky-vodacky-pulmaraton-hradec-kralove', 'rl-maraton-praha-dobris',
  'rl-christmas-night-run-olomouc', 't3-mikulassky-lesni-beh-struharov-u-mnichovic-2026-12-05',
  // 12. 12.
  'cb-christmas-run-praha-2026', 'cb-winter-milada-run-2026',
  // Vánoce a Silvestr
  'rl-vanocni-maraton-plzen', 'rl-vanocni-beh-na-sneznik', 'cb-pulnocni-silvestrovsko-novorocni-beh-metropoli-2026',
  // leden
  'sn-bezrucak', 'js-winter-weekend', 'cb-zimni-beh-na-blanik-2027'])

const DOW = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so']
function when(r) {
  const d = new Date(r.from + 'T12:00:00')
  let s = tr(DOW[d.getDay()]) + ' ' + d.getDate() + '. ' + (d.getMonth() + 1) + '.'
  if (r.to && r.to !== r.from) { const e = new Date(r.to + 'T12:00:00'); s += ' – ' + e.getDate() + '. ' + (e.getMonth() + 1) + '.' }
  return s
}

export default function Featured({ races, today, kmOf, go, mob }) {
  const byId = new Map(races.map((r) => [r.id, r]))
  const list = FEATURED.map((f) => ({ f, r: byId.get(f.id) })).filter((x) => x.r && (x.r.to || x.r.from) >= today).slice(0, 3)
  if (!list.length) return null
  return (
    <section aria-labelledby="feat-h" className="feat">
      <div className="feat-head">
        <h2 id="feat-h">{tr('Doporučujeme')}</h2>
        <span>{tr('Vybrané závody, které stojí za to')}</span>
      </div>
      <div className={mob ? 'feat-row mscroll' : 'feat-row'}>
        {list.map(({ f, r }) => {
          const href = '/zavod/' + r.id + '/'
          const km = kmOf(r)
          return (
            <article key={r.id} className="feat-card">
              <a href={href} onClick={(e) => { e.preventDefault(); go(href) }} className="feat-link">
                <div className="feat-img" style={{ backgroundImage: `url("${f.img}")`, backgroundPosition: f.pos }}>
                  <span className="feat-badge">★ {tr('Doporučujeme')}</span>
                  <span className="feat-date">{when(r)}</span>
                </div>
                <div className="feat-body">
                  <h3>{f.name || r.name}</h3>
                  <p className="feat-place">📍 {f.place || r.place}{km != null ? ' · ' + Math.round(km) + ' km ' + tr('od tebe') : ''}</p>
                  {f.hook && <p className="feat-hook">{tr(f.hook)}</p>}
                  <div className="feat-trk">{r.tracks.slice(0, 4).map((t, i) => <span key={i} className="trk"><b>{fmtKm(t[0])} km</b></span>)}</div>
                </div>
              </a>
              {f.credit && <a className="feat-credit" href={f.src} target="_blank" rel="noopener">{tr('Foto')}: {f.credit}{f.lic ? ', ' + f.lic : ''}</a>}
            </article>
          )
        })}
      </div>
    </section>
  )
}
