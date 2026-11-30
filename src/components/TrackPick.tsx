// @ts-nocheck
// Volba trati u uloženého závodu (víc tratí) – podle ní se počítá trénink, odhad cíle i odznaky
import { tr } from '../lib/i18n'
export default function TrackPick({ r, value, onPick }) {
  const ks = r.tracks.map((t) => t[0])
  return (
    <div className="tpick">
      <span>{tr('Poběžím')}:</span>
      {ks.map((k) => <button key={k} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => onPick(value === k ? null : k)}>{String(k).replace('.', ',')} km</button>)}
      {!value && <small>{tr('vyber trať – podle ní ti připravíme trénink')}</small>}
    </div>
  )
}
