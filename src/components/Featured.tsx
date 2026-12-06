// @ts-nocheck
// Doporučené závody – 3 karty s fotkou nad kalendářem. Po skončení závodu nastoupí další v pořadí.
import { tr } from '../lib/i18n'
import { fmtKm } from '../data/races'

// Pořadí = priorita. Fotky dodané pořadateli leží v public/featured/. Volitelně credit/lic/src pro uvedení autora.
export const FEATURED = [
  { id: 'js-winter-skyrace', hook: 'Zimní skyrace přes vrchol Ještědu', img: '/featured/jested-winter-skyrace.jpg', pos: '50% 35%' },
  { id: 't3-trailova-zavist-klubovna-tj-sokol-zvole-hlavni-197-252-45-zv-2026-12-13', name: 'Trailová Závist', place: 'Zvole u Prahy', hook: 'Zimní trail jižně od Prahy', img: '/featured/trailova-zavist.jpg', pos: '50% 62%' },
  { id: 'cb-silvestrovsky-beh-okolo-3-prehrad-2026', name: 'Silvestrovský běh okolo 3 přehrad', place: 'Jablonec nad Nisou', hook: 'Silvestrovská pětka kolem jabloneckých přehrad', img: '/featured/silvestr-3-prehrady.jpg', pos: '50% 45%' },
  // bez fotky = grafická karta (fotku lze doplnit, až ji pořadatel pošle)
  { id: 'rl-novorocni-pulmaraton-brno', name: 'Novoroční půlmaraton Brno', place: 'Brno-Pisárky', hook: 'Začni rok půlmaratonem nebo desítkou', art: 'silnice' },
  { id: 'rl-poricanske-jelito', hook: 'Zimní desítka s jelitem v cíli', art: 'smiseny' },
  { id: 'rl-lipno-ice-marathon', hook: 'Maraton po zamrzlém Lipně', art: 'led' },
]
const ART = {
  silnice: ['#7C2D12', '#C2410C', 'Silnice'],
  smiseny: ['#14532D', '#15803D', 'Silnice a terén'],
  trail: ['#1E3A8A', '#2563EB', 'Trail'],
  led: ['#0C4A6E', '#0EA5E9', 'Po ledu'],
}

// Odznak „TOP“ v seznamu: horní trojice + ruční výběr zajímavých závodů (pestrý mix termínů, krajů a typů)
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
        <h2 id="feat-h">{tr('TOP závody')}</h2>
        <span>{tr('Vybrané akce, které stojí za to')}</span>
      </div>
      <div className={mob ? 'feat-row mscroll' : 'feat-row'}>
        {list.map(({ f, r }, i) => {
          const href = '/zavod/' + r.id + '/'
          const km = kmOf(r)
          return (
            <article key={r.id} className="feat-card">
              <a href={href} onClick={(e) => { e.preventDefault(); go(href) }} className="feat-link">
                <div className={f.img ? 'feat-img' : 'feat-img feat-art'} style={f.img ? undefined : { background: 'linear-gradient(135deg,' + ART[f.art || 'silnice'][0] + ',' + ART[f.art || 'silnice'][1] + ')' }}>
                  {f.img ? <img className="feat-pic" src={f.img.replace('.jpg', '-800.webp')} srcSet={f.img.replace('.jpg', '-480.webp') + ' 480w, ' + f.img.replace('.jpg', '-800.webp') + ' 800w'} sizes="(max-width: 700px) 85vw, 400px" width="800" height="450" alt="" decoding="async" loading={i === 0 ? 'eager' : 'lazy'} fetchpriority={i === 0 ? 'high' : 'low'} />
                    : <span className="feat-art-txt" aria-hidden="true"><b>{r.tracks.length ? r.tracks.slice(0, 3).map((t) => fmtKm(t[0])).join(' / ') + ' km' : ''}</b><i>{tr(ART[f.art || 'silnice'][2])}</i></span>}
                  <span className="feat-badge">★ TOP</span>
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

// „Doporučeno pro tebe“ – osobní výběr (viz lib/recommend.ts); jiná barva a štítek než TOP
export const FORYOU = new Set()
export function ForYou({ list, kmOf, go, onSave, mob, title }) {
  if (!list || !list.length) return null
  return (
    <section aria-labelledby="fy-h" className="fy">
      <div className="feat-head">
        <h2 id="fy-h">{title || tr('Doporučeno pro tebe')}</h2>
        <span>{tr('Podobné závody, jako máš v kalendáři – typ, délka i oblast')}</span>
      </div>
      <div className={mob ? 'fy-row mscroll' : 'fy-row'}>
        {list.map((r) => {
          const href = '/zavod/' + r.id + '/'
          const km = kmOf(r)
          return (
            <article key={r.id} className="fy-card">
              <span className="fy-badge">👍 {tr('Pro tebe')}</span>
              <a href={href} onClick={(e) => { e.preventDefault(); go(href) }} className="fy-link">
                <p className="fy-date">{when(r)}</p>
                <h3>{r.name}</h3>
                <p className="feat-place">📍 {r.place.split(' – ')[0]}{km != null ? ' · ' + Math.round(km) + ' km' : ''}</p>
                <div className="feat-trk">{r.tracks.slice(0, 3).map((t, i) => <span key={i} className="trk"><b>{fmtKm(t[0])} km</b></span>)}</div>
              </a>
              <button className="fy-add" onClick={() => onSave(r.id)}>+ {tr('Do kalendáře')}</button>
            </article>
          )
        })}
      </div>
    </section>
  )
}
