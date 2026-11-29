// @ts-nocheck
// Doporučené závody – 3 karty s fotkou nad kalendářem. Po skončení závodu nastoupí další v pořadí.
import { tr } from '../lib/i18n'
import { fmtKm } from '../data/races'

// Pořadí = priorita. Fotky: dokud nemáme fotky od pořadatelů, používáme volně licencované snímky místa z Wikimedia Commons (uvedení autora je povinné).
export const FEATURED = [
  { id: 'js-winter-skyrace', hook: 'Zimní skyrace přes vrchol Ještědu',
    img: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/26/Je%C5%A1t%C4%9Bd_-_Libereck%C3%BD_kraj_-_Jizersk%C3%A9_hory_-_podzim_zima_-_prvn%C3%AD_sn%C3%ADh_07.jpg/960px-Je%C5%A1t%C4%9Bd_-_Libereck%C3%BD_kraj_-_Jizersk%C3%A9_hory_-_podzim_zima_-_prvn%C3%AD_sn%C3%ADh_07.jpg',
    pos: '50% 30%', credit: 'Jan Široký', lic: 'CC BY-SA 4.0',
    src: 'https://commons.wikimedia.org/wiki/File:Je%C5%A1t%C4%9Bd_-_Libereck%C3%BD_kraj_-_Jizersk%C3%A9_hory_-_podzim_zima_-_prvn%C3%AD_sn%C3%ADh_07.jpg' },
  { id: 't3-trailova-zavist-klubovna-tj-sokol-zvole-hlavni-197-252-45-zv-2026-12-13', name: 'Trailová Závist', place: 'Zvole u Prahy', hook: 'Trail kolem keltského hradiště Závist',
    img: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Hradi%C5%A1t%C4%9B_Z%C3%A1vist_u_Zbraslavi.jpg/960px-Hradi%C5%A1t%C4%9B_Z%C3%A1vist_u_Zbraslavi.jpg',
    pos: '50% 60%', credit: 'Prazak', lic: 'CC BY 3.0',
    src: 'https://commons.wikimedia.org/wiki/File:Hradi%C5%A1t%C4%9B_Z%C3%A1vist_u_Zbraslavi.jpg' },
  { id: 'cb-silvestrovsky-lazensky-beh-2026', name: 'Silvestrovský lázeňský běh', place: 'Poděbrady', hook: 'Rozlučka s rokem lázeňským parkem',
    img: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/L%C3%A1ze%C5%88sk%C3%BD_park%2C_Pod%C4%9Bbrady_%282019%29_08.jpg/960px-L%C3%A1ze%C5%88sk%C3%BD_park%2C_Pod%C4%9Bbrady_%282019%29_08.jpg',
    pos: '50% 55%', credit: 'Michal Louč', lic: 'CC BY-SA 4.0',
    src: 'https://commons.wikimedia.org/wiki/File:L%C3%A1ze%C5%88sk%C3%BD_park,_Pod%C4%9Bbrady_(2019)_08.jpg' },
]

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
              <a className="feat-credit" href={f.src} target="_blank" rel="noopener">{tr('Foto')}: {f.credit}, {f.lic}</a>
            </article>
          )
        })}
      </div>
    </section>
  )
}
