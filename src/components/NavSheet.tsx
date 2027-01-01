// @ts-nocheck
// Výběr navigace v telefonu. Naposledy použitá aplikace je první.
import { useEffect, useState } from 'react'
import { tr } from '../lib/i18n'
import { navApps, platform } from '../lib/nav'

const KEY = 'rundar.nav'
const last = () => { try { return localStorage.getItem(KEY) } catch { return null } }

export default function NavSheet({ r, place, onClose }) {
  const [pick, setPick] = useState(null)
  const [used] = useState(last)
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  const web = platform() === 'web'
  const apps = navApps(r).sort((a, b) => (b.id === used) - (a.id === used))
  return (
    <div className="navback" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="navTitle" className="navsheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div><h2 id="navTitle">{tr('Čím chceš navigovat?')}</h2><p>{place}</p></div>
          <button className="xbtn" onClick={onClose} aria-label={tr('Zavřít')}>✕</button>
        </div>
        {apps.map((a) => <a key={a.id} className="navapp" href={a.href} {...(web ? { target: '_blank', rel: 'noopener' } : {})} onClick={() => { try { localStorage.setItem(KEY, a.id) } catch { /* ignore */ } setPick(a) }}>
          <span>{tr(a.name)}</span>{a.id === used && <small>{tr('naposledy')}</small>}
        </a>)}
        {!r.gps && <p>{tr('Navigace vede do obce. Přesné místo startu najdeš u pořadatele.')}</p>}
        {pick && !web && <p role="status">{tr('Aplikace se neotevřela? Možná ji nemáš nainstalovanou.')} <a href={pick.web} target="_blank" rel="noopener">{tr('Otevřít na webu')}</a></p>}
      </div>
    </div>
  )
}
