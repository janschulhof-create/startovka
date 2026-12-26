// @ts-nocheck
/* „Můj výsledek“ u doběhnutého závodu v Mém kalendáři. */
import { useState } from 'react'
import { tr } from '../lib/i18n'
import { fmtKm } from '../data/races'

const toSec = (t) => { if (!t) return 0; const p = t.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1] }
export function pace(t, km) {
  const s = toSec(t); if (!s || !km) return ''
  const p = Math.round(s / km); return Math.floor(p / 60) + ':' + String(p % 60).padStart(2, '0') + ' /km'
}
const normTime = (v) => {
  const x = v.trim().replace(/[.,]/g, ':')
  if (!x) return null
  if (/^\d{1,3}:[0-5]\d(:[0-5]\d)?$/.test(x)) return x
  if (/^\d{1,3}$/.test(x)) return x + ':00'
  return undefined
}

export default function MyResult({ r, value, onSave, initial, startOpen = false, onCancel }) {
  const [edit, setEdit] = useState(startOpen)
  const [dist, setDist] = useState(value?.distance ?? initial?.distance ?? (r.tracks.length === 1 ? r.tracks[0][0] : ''))
  const [time, setTime] = useState(value?.time || initial?.time || '')
  const [place, setPlace] = useState(value?.place ?? '')
  const [note, setNote] = useState(value?.note || '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function save() {
    const t = normTime(time)
    if (t === undefined) return setErr(tr('Čas zadej jako h:mm:ss nebo mm:ss, např. 48:12.'))
    const d = dist === '' ? null : parseFloat(String(dist).replace(',', '.'))
    if (d !== null && !(d > 0 && d <= 400)) return setErr(tr('Zkontroluj délku trati.'))
    const pl = place === '' ? null : parseInt(place, 10)
    if (pl !== null && !(pl > 0)) return setErr(tr('Umístění musí být kladné číslo.'))
    setErr(''); setBusy(true)
    const e = await onSave({ race_id: r.id, distance: d, time: t, place: pl, note: note.trim().slice(0, 300) || null })
    setBusy(false)
    if (e) return setErr(tr('Uložení se nepovedlo: ') + e)
    setEdit(false)
  }
  const box = { background: '#FFFFFF', border: '1px solid #E2E0D8', borderTop: '3px solid #C2410C', borderRadius: 12, padding: '12px 16px', marginTop: -6, display: 'flex', flexWrap: 'wrap', gap: '8px 16px', alignItems: 'center' }
  if (!edit && value) {
    return (
      <div style={box}>
        <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: '.06em', textTransform: 'uppercase', color: '#7C2D12' }}>{tr('Můj výsledek')}</span>
        {value.distance && <span><b>{fmtKm(value.distance)} km</b></span>}
        {value.time && <span style={{ fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 20, fontWeight: 700 }}>{value.time}</span>}
        {value.time && value.distance && <span style={{ color: '#4A4F56' }}>{pace(value.time, value.distance)}</span>}
        {value.place && <span style={{ color: '#4A4F56' }}>{value.place}. {tr('místo')}</span>}
        {value.note && <span style={{ color: '#4A4F56', fontStyle: 'italic' }}>„{value.note}“</span>}
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 12 }}>
          <button className="linkbtn" onClick={() => setEdit(true)} style={{ fontSize: 13 }}>{tr('Upravit')}</button>
          <button className="linkbtn" onClick={() => onSave(null)} style={{ fontSize: 13, color: '#5A5F66' }}>{tr('Smazat')}</button>
        </span>
      </div>
    )
  }
  if (!edit) return <div style={{ ...box, padding: '8px 16px' }}><button className="linkbtn" onClick={() => setEdit(true)} style={{ fontSize: 14 }}>+ {tr('Zapsat můj výsledek')}</button><span style={{ fontSize: 13, color: '#5A5F66' }}>{tr('čas, trať a umístění – uvidíš je jen ty')}</span></div>
  const inp = { minHeight: 40, font: '500 15px Inter,InterFB,sans-serif', border: '1px solid #D9D6CC', borderRadius: 10, padding: '0 10px' }
  return (
    <div style={box}>
      <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: '.06em', textTransform: 'uppercase', color: '#7C2D12', flexBasis: '100%' }}>{tr('Zapiš si svůj výsledek')}</span>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, color: '#4A4F56' }}>{tr('Trať')}
        {r.tracks.length > 1 ? <select value={dist} onChange={(e) => setDist(e.target.value)} style={inp}><option value="">–</option>{r.tracks.map((t) => <option key={t[0]} value={t[0]}>{fmtKm(t[0])} km</option>)}</select>
          : <input type="text" inputMode="decimal" value={dist} onChange={(e) => setDist(e.target.value)} placeholder="km" style={{ ...inp, width: 80 }} />}
      </label>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, color: '#4A4F56' }}>{tr('Čas')}
        <input type="text" value={time} onChange={(e) => setTime(e.target.value)} placeholder="h:mm:ss" style={{ ...inp, width: 110 }} />
      </label>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, color: '#4A4F56' }}>{tr('Umístění')}
        <input type="number" min="1" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="–" style={{ ...inp, width: 80 }} />
      </label>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, color: '#4A4F56', flex: '1 1 160px' }}>{tr('Poznámka')}
        <input type="text" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={tr('např. osobák, bláto, krize na 8. km')} style={inp} />
      </label>
      <span style={{ display: 'flex', gap: 8, alignSelf: 'flex-end' }}>
        <button className="btn" disabled={busy} onClick={save} style={{ minHeight: 40 }}>{busy ? tr('Ukládám…') : tr('Uložit')}</button>
        {<button className="ghost" onClick={() => (onCancel ? onCancel() : setEdit(false))} style={{ minHeight: 40 }}>{tr('Zrušit')}</button>}
      </span>
      {err && <p role="alert" style={{ margin: 0, flexBasis: '100%', fontSize: 13.5, color: '#B42318' }}>{err}</p>}
    </div>
  )
}
