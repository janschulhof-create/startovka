// @ts-nocheck
// Přehledové stránky /zavody/ a /zavody/<slug>/ (kraje, města, měsíce, délky, typy)
import { tr, getLang } from '../lib/i18n'
import { fmtKm, SURFLAB } from '../data/races'
import { landings, introOf, GROUPS, monthName } from '../lib/landing'

const BOX = { background: '#FFFFFF', border: '1px solid #E2E0D8', borderRadius: 14 }
const SG = "'Space Grotesk',SGFB,sans-serif"
const DOW = { cs: ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] }

export default function Landing({ slug, races, today, go }) {
  const en = getLang() === 'en'
  const all = landings(races, today), p = slug ? all.find((x) => x.slug === slug) : null
  const A = ({ to, children, style, className }) => <a href={to} className={className} style={style} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(to) }}>{children}</a>
  const title = p ? (en ? p.h1en : p.h1) : en ? 'Running races by region, town and month' : 'Běžecké závody podle kraje, města a měsíce'
  if (typeof document !== 'undefined') document.title = title + ' | Rundar'
  const groups = GROUPS.map(([g, cs, e]) => {
    const l = all.filter((x) => x.group === g && x !== p)
    return l.length > 0 && <section key={g} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <h2 style={{ margin: 0, fontFamily: SG, fontSize: 18 }}>{en ? e : cs}</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{l.map((x) => <A key={x.slug} to={x.path} className="chip" style={{ textDecoration: 'none', color: '#22252A', display: 'inline-flex', alignItems: 'center', gap: 6 }}>{en ? x.labelEn : x.label} <span style={{ color: '#5A5F66', fontSize: 12.5 }}>{x.races.length}</span></A>)}</div>
    </section>
  })
  let m = ''
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <A to="/" style={{ color: '#C2410C', fontWeight: 600, textDecoration: 'none', fontSize: 15 }}>← {tr('Zpět na závody')}</A>
        {slug && <A to="/zavody/" style={{ color: '#C2410C', fontSize: 15 }}>{tr('Všechny přehledy')}</A>}
      </div>
      <div style={{ ...BOX, padding: '20px 22px' }}>
        <h1 style={{ margin: 0, fontFamily: SG, fontSize: 'clamp(24px, 4vw, 34px)', lineHeight: 1.12, letterSpacing: '-0.01em' }}>{slug && !p ? tr('Tady teď žádné závody nemáme') : title}</h1>
        <p style={{ margin: '10px 0 0', fontSize: 15.5, lineHeight: 1.6, maxWidth: '72ch' }}>{p ? introOf(p, en) : slug ? tr('Zkus jiný přehled, nebo se podívej do celého kalendáře.') : en ? 'Pick a region, town, month or distance.' : 'Vyber si kraj, město, měsíc nebo délku. Přehledy se obnovují spolu s kalendářem.'}</p>
      </div>
      {p && <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {p.races.map((r) => {
          const mk = r.from.slice(0, 7), head = mk !== m && p.group !== 'mesice'; m = mk
          const d = new Date(r.from + 'T12:00:00')
          return <div key={r.id} style={{ display: 'contents' }}>
            {head && <h2 className="wkhead" style={{ textTransform: 'none' }}>{monthName(mk, en).replace(/^./, (c) => c.toUpperCase())}</h2>}
            <A to={'/zavod/' + r.id + '/'} style={{ ...BOX, padding: '11px 14px', textDecoration: 'none', color: '#15171A', display: 'grid', gridTemplateColumns: '58px minmax(0,1fr)', gap: 12, alignItems: 'center' }}>
              <span style={{ textAlign: 'center', lineHeight: 1.15 }}><b style={{ fontFamily: SG, fontSize: 18 }}>{d.getDate()}. {d.getMonth() + 1}.</b><br /><span style={{ fontSize: 12, color: '#5A5F66' }}>{DOW[en ? 'en' : 'cs'][d.getDay()]}{r.start ? ' ' + r.start : ''}</span></span>
              <span style={{ minWidth: 0 }}><b style={{ fontSize: 15.5 }}>{r.name}</b><br /><span style={{ fontSize: 13.5, color: '#5A5F66' }}>{r.place.split(' – ')[0]}{r.tracks.length ? ' · ' + r.tracks.slice(0, 4).map((t) => fmtKm(t[0])).join(' / ') + ' km' : ''}{r.surface !== 'neuvedeno' && SURFLAB[r.surface] ? ' · ' + SURFLAB[r.surface] : ''}</span></span>
            </A>
          </div>
        })}
      </div>}
      {groups}
    </section>
  )
}
