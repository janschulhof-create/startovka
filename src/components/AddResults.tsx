// @ts-nocheck
// „Přidat výsledky“ – odkaz na výsledky celého závodu (časomíra, web pořadatele). Samotné výsledkovky k nám nenahráváme.
import { useEffect, useState } from 'react'
import { tr } from '../lib/i18n'
import { supabase } from '../lib/auth'

export default function AddResults({ r, onClose, onAdded }) {
  const [url, setUrl] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState('')
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  async function send() {
    setErr('')
    let u = url.trim(); if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u
    try { const x = new URL(u); if (!/^https?:$/.test(x.protocol) || !x.hostname.includes('.') || u.length > 500) throw 0; u = x.href } catch { return setErr(tr('Vlož celý odkaz, např. https://www.casomira.cz/vysledky')) }
    if (!supabase) return setErr(tr('Odesílání funguje jen na ostrém webu.'))
    setBusy(true)
    const { data, error } = await supabase.rpc('add_race_results', { p_race: r.id, p_url: u })
    setBusy(false)
    if (error) return setErr(tr('Odeslání se nepovedlo: ') + error.message)
    if (data === 'ok') onAdded(u)
    setDone(data)
  }
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose() }} style={{ position: 'fixed', inset: 0, background: 'rgba(21,23,26,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12, zIndex: 80 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="arTitle" style={{ background: '#fff', borderRadius: 16, maxWidth: 460, width: '100%', padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div><h2 id="arTitle" style={{ margin: 0, fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 22 }}>{tr('Přidat výsledky')}</h2><p style={{ margin: '4px 0 0', fontSize: 14, color: '#4A4F56' }}>{r.name}</p></div>
          <button className="xbtn" onClick={onClose} aria-label={tr('Zavřít')}>✕</button>
        </div>
        {done ? <>
          <p role="status" style={{ margin: 0, fontSize: 15, lineHeight: 1.6 }}>{done === 'ok' ? tr('Hotovo, odkaz na výsledky už je u závodu.') : tr('Díky! Odkaz nejdřív ověříme, u závodu se objeví obvykle do dvou dnů.')}</p>
          <button className="btn" onClick={onClose}>{tr('Zavřít')}</button>
        </> : <>
          <div className="fld"><label htmlFor="arurl">{tr('Odkaz na výsledky celého závodu')}</label><input id="arurl" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') send() }} placeholder="https://" autoFocus /></div>
          <p style={{ margin: 0, fontSize: 13, color: '#5A5F66', lineHeight: 1.5 }}>{tr('Stránka časomíry nebo pořadatele. Svůj vlastní čas si zapíšeš v Můj profil.')} <a href="/navody/#vysledky-zavodu" target="_blank" style={{ color: '#C2410C' }}>{tr('Návod')}</a></p>
          {err && <p role="alert" style={{ margin: 0, fontSize: 14, color: '#B42318' }}>{err}</p>}
          <button className="btn" disabled={busy} onClick={send} style={{ minHeight: 46 }}>{busy ? tr('Odesílám…') : tr('Odeslat')}</button>
        </>}
      </div>
    </div>
  )
}
