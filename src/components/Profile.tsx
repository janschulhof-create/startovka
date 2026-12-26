// @ts-nocheck
// Můj profil: úroveň, body, odznaky, rychlé akce (trénink, kalendář .ics)
import { useEffect, useState } from 'react'
import { tr } from '../lib/i18n'
import { supabase, callStrava, stravaStale, deleteAccount } from '../lib/auth'
import { computeProfile } from '../lib/badges'
import Notify from './Notify'

export default function Profile({ user, initials, savedRaces, myRes, myDist, today, go, onIcs, onBack, summary, mine = [], onEdit, onDeleted, home }) {
  const [del, setDel] = useState({ open: false, busy: false, error: '' })
  async function doDelete() {
    setDel({ open: true, busy: true, error: '' })
    try { await deleteAccount(); onDeleted() } catch (e) { setDel({ open: true, busy: false, error: e.message }) }
  }
  const [extra, setExtra] = useState({ strava: false, activities: [], added: 0 })
  const [hid, setHid] = useState([])
  const [showAll, setShowAll] = useState(false)
  useEffect(() => {
    if (!supabase || !user || user.method === 'demo') return
    let off = false
    ;(async () => {
      const [{ data: st }, { data: acts }, { count }] = await Promise.all([
        supabase.from('strava_status').select('*').maybeSingle(),
        supabase.from('activities').select('start_date_local,distance').gte('start_date_local', '2026-01-01').limit(3000),
        supabase.from('user_races').select('id', { count: 'exact', head: true }).eq('submitter', user.id),
      ])
      if (!off) setExtra({ strava: !!st, activities: acts || [], added: count || 0 })
      supabase.from('user_races').select('id,name,date_from,hide_reason').eq('submitter', user.id).eq('hidden', true).not('hide_reason', 'is', null).then(({ data }) => { if (!off) setHid(data || []) })
      if (st && stravaStale(st.last_sync)) {
        await callStrava('sync')
        const { data: a2 } = await supabase.from('activities').select('start_date_local,distance').gte('start_date_local', '2026-01-01').limit(3000)
        if (!off) setExtra({ strava: true, activities: a2 || [], added: count || 0 })
      }
    })().catch(() => {})
    return () => { off = true }
  }, [user && user.id])
  const p = computeProfile({ user, savedRaces, myRes, myDist, strava: extra.strava, activities: extra.activities, added: extra.added, today })
  const pct = p.level.to ? Math.round(((p.points - p.level.from) / (p.level.to - p.level.from)) * 100) : 100
  const badges = [...p.badges].sort((a, b) => (b.ok - a.ok))
  const shown = showAll ? badges : badges.slice(0, 10)
  return (
    <>
      <div className="prof">
        <div className="prof-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="avatar notranslate" translate="no" aria-hidden="true" style={{ width: 52, height: 52, fontSize: 17 }}>{initials}</span>
            <div>
              <p style={{ margin: 0, fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 24, fontWeight: 700 }}>{tr('Můj profil')}</p>
              <span className="prof-lvl">🏃 {tr('Úroveň')} {p.level.n} · {tr(p.level.name)} · {p.points} {tr('bodů')}</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="act" onClick={() => go('/trenink/')} style={{ background: '#C2410C', borderColor: '#C2410C', color: '#fff' }}>{tr('Můj trénink →')}</button>
            <button className="act" onClick={onIcs}>{tr('Stáhnout do kalendáře (.ics)')}</button>
            <button className="act" onClick={onBack}>{tr('Zpět na všechny závody')}</button>
          </div>
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#C9CCD1', marginBottom: 6 }}>
            <span>{tr(p.level.motto)}</span>
            <span>{p.level.to ? (p.level.to - p.points) + ' ' + tr('bodů do úrovně') + ' ' + tr(p.level.nextName) : tr('Nejvyšší úroveň!')}</span>
          </div>
          <div className="prof-bar"><i style={{ width: pct + '%' }} /></div>
        </div>
        <div className="prof-stats">
          <span><b>{p.earned}</b>/{p.badges.length} {tr('odznaků')}</span>
          <span><b>{p.stats.saved}</b>{tr('v kalendáři')}</span>
          <span><b>{p.stats.done}</b>{tr('doběhnuto')}</span>
          <span><b>{p.stats.verified}</b>{tr('ověřeno Stravou')}</span>
          {!extra.strava && <span style={{ background: '#7C2D12', color: '#FFD9C2', cursor: 'pointer' }} onClick={() => go('/trenink/')}>🔗 {tr('Propoj Stravu a závody se potvrdí samy')}</span>}
        </div>
        <p style={{ margin: 0, fontSize: 13, color: '#9AA0A8' }}>{summary}</p>
      </div>
      {mine.length > 0 && <section aria-labelledby="mine-h" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 id="mine-h" style={{ margin: 0, font: "700 22px 'Space Grotesk',SGFB,sans-serif" }}>{tr('Závody, které jsem přidal(a)')}</h2>
        {[...mine].sort((a, b) => a.from.localeCompare(b.from)).map((r) => (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: '#fff', border: '1px solid #E2E0D8', borderRadius: 12, padding: '10px 14px' }}>
            <span style={{ minWidth: 0 }}><b>{r.name}</b><br /><span style={{ fontSize: 13.5, color: '#5A5F66' }}>{r.from.split('-').reverse().map(Number).join('. ')} · {r.place}</span></span>
            <button className="ghost" onClick={() => onEdit(r)} style={{ minHeight: 38, fontSize: 13.5, flexShrink: 0 }}>{tr('Upravit')}</button>
          </div>))}
      </section>}
      {hid.length > 0 && <section aria-labelledby="hid-h" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 id="hid-h" style={{ margin: 0, font: "700 22px 'Space Grotesk',SGFB,sans-serif" }}>{tr('Skryté závody')}</h2>
        {hid.map((r) => <div key={r.id} style={{ background: '#fff', border: '1px solid #E2E0D8', borderRadius: 12, padding: '10px 14px', fontSize: 14, lineHeight: 1.5 }}><b>{r.name}</b> · {r.date_from.split('-').reverse().map(Number).join('. ')}<br />{tr('Důvod: ')}{r.hide_reason}</div>)}
        <p style={{ margin: 0, fontSize: 13.5, color: '#5A5F66' }}>{tr('Nesouhlasíš? Napiš na ahoj@rundar.run a posoudíme to znovu.')}</p>
      </section>}
      <section aria-labelledby="bdg-h" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="feat-head"><h2 id="bdg-h" style={{ margin: 0, font: "700 22px 'Space Grotesk',SGFB,sans-serif" }}>{tr('Odznaky')}</h2><span style={{ fontSize: 14, color: '#5A5F66' }}>{tr('Body získáš za odznaky, doběhnuté a potvrzené závody i zapsané výsledky.')}</span></div>
        <div className="badges">
          {shown.map((b) => (
            <div key={b.id} className={b.ok ? 'bdg ok' : 'bdg'} title={b.desc}>
              <span className="ic" aria-hidden="true">{b.icon}</span>
              <b>{tr(b.name)}</b>
              <small>{tr(b.desc)}</small>
              {b.ok ? <em>+{b.pts} {tr('bodů')} ✓</em> : b.prog ? <><span className="pb"><i style={{ width: Math.min(100, (b.prog[0] / b.prog[1]) * 100) + '%' }} /></span><small>{b.prog[0]} / {b.prog[1]}</small></> : <small style={{ color: '#9AA0A8' }}>+{b.pts} {tr('bodů')}</small>}
            </div>
          ))}
        </div>
        {badges.length > 10 && <button className="linkbtn" onClick={() => setShowAll(!showAll)} style={{ alignSelf: 'flex-start' }}>{showAll ? tr('Méně odznaků') : tr('Zobrazit všechny odznaky') + ' (' + badges.length + ')'}</button>}
      </section>
      {supabase && user && user.method !== 'demo' && <Notify home={home} />}
      {user && user.method !== 'demo' && <section aria-labelledby="acc-h" style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
        <h2 id="acc-h" style={{ margin: 0, font: "700 22px 'Space Grotesk',SGFB,sans-serif" }}>{tr('Účet a soukromí')}</h2>
        <p style={{ margin: 0, fontSize: 14, color: '#5A5F66' }}>{tr('Přihlášený účet: ')}<span className="notranslate" translate="no">{user.email}</span> · <a href="/ochrana-udaju/" onClick={(e) => { e.preventDefault(); go('/ochrana-udaju/') }} style={{ color: '#C2410C' }}>{tr('Ochrana osobních údajů')}</a></p>
        {!del.open ? <button className="ghost" onClick={() => setDel({ open: true, busy: false, error: '' })} style={{ minHeight: 38, fontSize: 13.5, color: '#B42318' }}>{tr('Smazat účet')}</button> : (
          <div role="alertdialog" aria-labelledby="del-h" style={{ background: '#fff', border: '1px solid #F0B8B2', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 560 }}>
            <b id="del-h">{tr('Opravdu smazat účet?')}</b>
            <span style={{ fontSize: 14, lineHeight: 1.55 }}>{tr('Smažeme tvůj účet, uložené závody, výsledky i data ze Stravy. Nejde to vrátit. Závody, které jsi přidal(a), zůstanou v kalendáři bez vazby na tebe.')}</span>
            {del.error && <span role="alert" style={{ fontSize: 14, color: '#B42318' }}>{del.error}</span>}
            <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn" disabled={del.busy} onClick={doDelete} style={{ background: '#B42318', borderColor: '#B42318' }}>{del.busy ? tr('Mažu…') : tr('Ano, smazat účet')}</button>
              <button className="ghost" disabled={del.busy} onClick={() => setDel({ open: false, busy: false, error: '' })}>{tr('Zrušit')}</button>
            </span>
          </div>)}
      </section>}
    </>
  )
}
