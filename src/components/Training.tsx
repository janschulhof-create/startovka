// @ts-nocheck
/* Můj trénink – napojení na Stravu, stav běžce a doporučený plán. */
import { useEffect, useMemo, useState } from 'react'
import { tr, getLang } from '../lib/i18n'
import { supabase, callStrava, stravaStale } from '../lib/auth'
import { analyze, fmtPace, fmtTime } from '../lib/training'

const BOX = { background: '#FFFFFF', border: '1px solid #E2E0D8', borderRadius: 14, padding: '18px 20px' }
const H = { margin: '0 0 10px', fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 20 }
const DOWS = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so']
const STRAVA = '#FC5200'

/** Ukázkový trénink – vymyšlená, ale „lidská“ data (různé týdny, výpadky, závody), aby si člověk mohl Můj trénink prohlédnout bez Stravy. */
function demoActs() {
  // deterministický generátor: stejný den = stejná data
  const rnd = (n) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296 }
  const out = [], now = new Date(); let id = 1
  const today = Math.floor(now.getTime() / 864e5)
  // charakter týdne podle toho, kolik týdnů zpátky je (0 = tento týden)
  const WEEK = { 2: 0.55, 5: 1.25, 7: 0.15, 8: 0.7, 11: 0, 12: 0.6, 14: 1.2, 16: 0.45 }
  // pravděpodobnost běhu podle dne v týdnu (ne, po … so)
  const P = [0.9, 0.12, 0.8, 0.3, 0.75, 0.1, 0.55]
  for (let d = 126; d >= 1; d--) {
    const day = today - d, t = new Date(day * 864e5), dow = t.getUTCDay(), wk = Math.floor(d / 7)
    const f = WEEK[wk] ?? (0.8 + rnd(wk * 101) * 0.45)
    const grow = 0.85 + (126 - d) / 126 * 0.3
    let km, pace, name = 'Běh', type = null, elev
    if (d === 38) { km = 21.1; pace = 287; name = 'Půlmaraton'; type = 1; elev = 95 }
    else if (d === 82) { km = 10; pace = 279; name = 'Závod 10 km'; type = 1; elev = 40 }
    else if (d === 60) { km = 16.4; pace = 372; name = 'Trail s kamarády'; elev = 610 }
    else {
      if (f === 0 || rnd(day * 7 + 1) > P[dow] * Math.min(1, f + 0.15)) continue
      const r = rnd(day * 13 + 5)
      if (dow === 0) { km = (11 + r * 9) * f * grow; pace = 330 + r * 25; name = km > 16 ? 'Dlouhý běh' : 'Nedělní běh' }
      else if (dow === 4 && r > 0.35) { km = (6 + r * 5) * Math.max(0.7, f); pace = 272 + r * 20; name = r > 0.7 ? 'Intervaly 6× 1 km' : 'Tempo' }
      else { km = (4.5 + r * 6) * Math.max(0.6, f) * grow; pace = 318 + r * 45; name = r < 0.15 ? 'Lehký výklus' : 'Běh' }
      km = Math.max(3, Math.round(km * 10) / 10)
      elev = Math.round(15 + rnd(day * 3) ** 2 * (km * 22))
    }
    const hh = [6, 7, 12, 17, 18, 19][Math.floor(rnd(day * 17) * 6)], mm = Math.floor(rnd(day * 19) * 60)
    out.push({ id: id++, start_date_local: t.toISOString().slice(0, 10) + 'T' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':00', distance: km * 1000, moving_time: Math.round(km * pace), elev_gain: elev, workout_type: type, name, sport_type: 'Run' })
  }
  return out
}

export default function Training({ user, openAuth, races, myRes, saved, go, myDist, onDist }) {
  const [st, setSt] = useState({ loading: true, connected: false, name: '', lastSync: null })
  const [acts, setActs] = useState([])
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [demo, setDemo] = useState(false)

  const call = callStrava
  async function loadAll() {
    if (!supabase || !user) return setSt((s) => ({ ...s, loading: false }))
    const { data: s } = await supabase.from('strava_status').select('*').maybeSingle()
    const since = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10)
    const { data: a } = await supabase.from('activities').select('*').gte('start_date_local', since).order('start_date_local').limit(2000)
    setActs(a || [])
    setSt({ loading: false, connected: !!s, name: s?.athlete_name || '', lastSync: s?.last_sync || null })
    return s
  }
  async function sync(quiet) {
    setBusy('sync'); if (!quiet) setMsg('')
    try { const r = await call('sync'); if (!quiet) setMsg(r.synced ? tr('Staženo běhů: ') + r.synced : tr('Vše je aktuální.')); await loadAll() } catch (e) { setMsg(e.message) }
    setBusy('')
  }
  async function connect() {
    setBusy('connect'); setMsg('')
    try {
      const state = Math.random().toString(36).slice(2)
      sessionStorage.setItem('rundar.strava.state', state)
      const r = await call('authorize_url', { redirect_uri: location.origin + '/trenink/', state })
      location.href = r.url
    } catch (e) { setMsg(e.message); setBusy('') }
  }
  async function disconnect() {
    if (!window.confirm(tr('Odpojit Stravu? Stažené běhy z Rundaru smažeme.'))) return
    setBusy('dis')
    try { await call('disconnect'); setActs([]); setSt({ loading: false, connected: false, name: '', lastSync: null }) } catch (e) { setMsg(e.message) }
    setBusy('')
  }

  // návrat ze Stravy (?code=…)
  useEffect(() => {
    if (!user) { setSt((s) => ({ ...s, loading: false })); return }
    const q = new URLSearchParams(location.search)
    if (q.get('error')) { setMsg(tr('Propojení se Stravou bylo zrušeno.')); history.replaceState(null, '', '/trenink/') }
    if (q.get('code')) {
      const ok = q.get('state') && q.get('state') === sessionStorage.getItem('rundar.strava.state')
      history.replaceState(null, '', '/trenink/')
      if (!ok) { setMsg(tr('Propojení se nepodařilo ověřit – zkus to prosím znovu.')); loadAll(); return }
      setBusy('connect')
      call('exchange', { code: q.get('code'), scope: q.get('scope') || '' })
        .then(() => call('sync')).then((r) => setMsg(tr('Strava propojena! Staženo běhů: ') + (r.synced || 0)))
        .catch((e) => setMsg(e.message)).finally(() => { setBusy(''); loadAll() })
      return
    }
    loadAll().then((s) => { if (s && stravaStale(s.last_sync)) sync(true) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // nejbližší uložený závod a výsledky z Rundaru
  const nextRace = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    const r = races.filter((x) => saved.includes(x.id) && x.from >= today).sort((a, b) => a.from.localeCompare(b.from))[0]
    if (!r) return null
    const d = (myDist && myDist[r.id]) || (r.tracks && r.tracks.length ? Math.max(...r.tracks.map((t) => t[0])) : null)
    return { name: r.name, from: r.from, distance: d, id: r.id, tracks: (r.tracks || []).map((t) => t[0]), picked: !!(myDist && myDist[r.id]) }
  }, [races, saved, myDist])
  const rundarResults = useMemo(() => Object.values(myRes || {}).map((v) => { const r = races.find((x) => x.id === v.race_id); return r ? { ...v, date: r.from, name: r.name } : null }).filter(Boolean), [myRes, races])

  const data = demo ? demoActs() : acts
  const A = useMemo(() => (data.length ? analyze(data, { rundarResults: demo ? [] : rundarResults, race: nextRace }) : null), [data, rundarResults, nextRace, demo])
  if (typeof document !== 'undefined') document.title = tr('Můj trénink') + ' | Rundar'

  const head = (
    <div style={{ ...BOX, background: '#15171A', color: '#fff', border: 0, display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between', alignItems: 'center' }}>
      <div>
        <h1 style={{ margin: 0, fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 28 }}>{demo ? tr('Ukázkový trénink') : tr('Můj trénink')}</h1>
        <p style={{ margin: '4px 0 0', color: '#C9CCD1', fontSize: 14 }}>{demo ? tr('Vymyšlená data – takhle bude vypadat tvůj trénink po propojení Stravy') : st.connected ? tr('Strava: ') + (st.name || tr('propojeno')) + (st.lastSync ? ' · ' + tr('aktualizováno ') + new Date(st.lastSync).toLocaleString(getLang() === 'en' ? 'en-GB' : 'cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '') : tr('Propoj Stravu a uvidíš svoji formu a plán na příští týden.')}</p>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {demo && <button className="act" onClick={() => setDemo(false)}>{tr('Zavřít ukázkový trénink')}</button>}
        {!demo && st.connected && <><button className="act" disabled={!!busy} onClick={() => sync()}>{busy === 'sync' ? tr('Stahuji…') : tr('Aktualizovat ze Stravy')}</button><button className="act" disabled={!!busy} onClick={disconnect}>{tr('Odpojit')}</button></>}
      </div>
    </div>
  )

  if (!user && !demo) return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{head}
      <div style={BOX}><p style={{ margin: '0 0 14px', fontSize: 15, lineHeight: 1.6 }}>{tr('Pro napojení Stravy se nejdřív přihlas. Pak uvidíš svůj týdenní objem, formu, odhad výkonnosti a doporučený trénink.')}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><button className="btn" onClick={() => openAuth('login')}>{tr('Přihlásit se')}</button><button className="ghost" onClick={() => setDemo(true)}>{tr('Ukázkový trénink')}</button></div></div>
    </section>)

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {head}
      {msg && <div role="status" style={{ ...BOX, padding: '12px 16px', background: '#FCE9DD', borderColor: '#F2C4A6', color: '#7C2D12' }}>{msg}</div>}
      {!demo && !st.loading && !st.connected && (
        <div style={BOX}>
          <h2 style={H}>{tr('Propoj Stravu')}</h2>
          <ul style={{ margin: '0 0 14px', paddingLeft: 20, lineHeight: 1.7, fontSize: 15 }}>
            <li>{tr('Stáhneme tvoje běhy za posledních 6 měsíců (jen běh, nic jiného).')}</li>
            <li>{tr('Bereme název, datum, délku, čas a převýšení. Tep ani trasu neukládáme a běhy „Jen pro mě“ vynecháme.')}</li>
            <li>{tr('Spočítáme objem, formu a únavu a odhadneme tvoji výkonnost.')}</li>
            <li>{tr('Doporučíme trénink na příští týden – s ohledem na tvůj nejbližší závod z Mého kalendáře.')}</li>
            <li>{tr('Data vidíš jen ty. Propojení můžeš kdykoli zrušit a data se smažou.')} <a href="/ochrana-udaju/" onClick={(e) => { e.preventDefault(); go('/ochrana-udaju/') }} style={{ color: '#C2410C' }}>{tr('Ochrana osobních údajů')}</a></li>
          </ul>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn" disabled={!!busy} onClick={connect} style={{ background: STRAVA, borderColor: STRAVA }}>{busy === 'connect' ? tr('Přesměrovávám…') : tr('Propojit se Stravou')}</button>
            <button className="ghost" onClick={() => setDemo(true)}>{tr('Nejdřív ukázkový trénink')}</button>
          </div>
        </div>
      )}
      {(st.connected || demo) && !A && !busy && <div style={BOX}>{tr('Zatím tu nejsou žádné běhy. Klikni na „Aktualizovat ze Stravy“.')}</div>}
      {busy === 'connect' && <div style={BOX}>{tr('Propojuji a stahuji běhy…')}</div>}
      {A && <Dashboard A={A} nextRace={nextRace} go={go} onDist={onDist} />}
      {(A || (!st.connected && !demo)) && <p style={{ margin: 0, fontSize: 12.5, color: '#5A5F66', lineHeight: 1.6 }}>{tr('Výpočty jsou orientační (model výkonnosti podle J. Danielse, zátěž podle tempa a převýšení). Nejsou lékařskou ani trenérskou radou – při bolesti nebo nemoci trénink vynech.')} {st.connected && <span style={{ color: STRAVA, fontWeight: 600 }}>Powered by Strava</span>}</p>}
    </section>
  )
}

function Stat({ label, value, sub }) {
  return <div style={{ flex: '1 1 140px', background: '#F5F4EF', borderRadius: 12, padding: '12px 14px' }}><div style={{ fontSize: 12.5, color: '#5A5F66', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>{label}</div><div style={{ fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 26, fontWeight: 700, marginTop: 2 }}>{value}</div>{sub && <div style={{ fontSize: 12.5, color: '#5A5F66' }}>{sub}</div>}</div>
}

function Dashboard({ A, nextRace, go, onDist }) {
  const maxKm = Math.max(10, ...A.weeks.map((w) => w.km))
  const P = A.paces
  return (<>
    <div style={{ ...BOX, borderLeft: '6px solid ' + A.status.color }}>
      <p style={{ margin: 0, fontSize: 13, color: '#5A5F66', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>{tr('Tvůj stav')}</p>
      <h2 style={{ ...H, fontSize: 26, color: A.status.color, margin: '2px 0 6px' }}>{tr(A.status.label)}</h2>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>{tr(A.status.text)}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
        <Stat label={tr('Kondice')} value={Math.round(A.fitness)} sub={tr('dlouhodobá zátěž (42 dní)')} />
        <Stat label={tr('Únava')} value={Math.round(A.fatigue)} sub={tr('zátěž za poslední týden')} />
        <Stat label={tr('Forma')} value={(A.form > 0 ? '+' : '') + Math.round(A.form)} sub={tr('kondice mínus únava')} />
        <Stat label={tr('Poměr zátěže')} value={A.acwr ? A.acwr.toFixed(2) : '–'} sub={tr('ideálně 0,8–1,3')} />
      </div>
    </div>

    <div style={BOX}>
      <h2 style={H}>{tr('Objem')}</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <Stat label={tr('Km týdně')} value={A.avgKm.toFixed(1)} sub={tr('průměr 4 týdnů')} />
        <Stat label={tr('Běhů týdně')} value={A.avgRuns.toFixed(1)} />
        <Stat label={tr('Nejdelší běh')} value={A.longest.toFixed(1) + ' km'} sub={tr('za 4 týdny')} />
        <Stat label={tr('Průměrné tempo')} value={A.avgPace ? fmtPace(A.avgPace) : '–'} sub="min/km" />
      </div>
      <div aria-label={tr('Kilometry po týdnech')} style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 120, marginTop: 16 }}>
        {A.weeks.map((w, i) => <div key={i} title={w.km.toFixed(1) + ' km, ' + w.runs + tr(' běhů')} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
          <span style={{ fontSize: 11, color: '#5A5F66' }}>{w.km >= 1 ? Math.round(w.km) : ''}</span>
          <div style={{ width: '100%', height: Math.max(2, (w.km / maxKm) * 90), background: i === A.weeks.length - 1 ? '#C2410C' : '#F2C4A6', borderRadius: 4 }} />
        </div>)}
      </div>
      <p style={{ margin: '6px 0 0', fontSize: 12, color: '#5A5F66' }}>{tr('Kilometry po týdnech, posledních 12 týdnů (vpravo poslední týden).')}</p>
    </div>

    {A.vdot && <div style={BOX}>
      <h2 style={H}>{tr('Výkonnost')}</h2>
      <p style={{ margin: '0 0 12px', fontSize: 14, color: '#4A4F56' }}>{tr('Odhad výkonnosti (VDOT): ')}<b style={{ color: '#15171A', fontSize: 18 }}>{A.vdot.toFixed(1)}</b> · {A.est.basis === 'race' ? tr('podle závodu: ') + A.est.from.src + ' (' + A.est.from.date.split('-').reverse().join('. ') + ')' : tr('podle tréninkových běhů – po prvním závodě bude přesnější')}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {A.predictions.map((p) => <Stat key={p.label} label={tr(p.label)} value={fmtTime(p.time)} sub={tr('odhad času')} />)}
      </div>
      <h3 style={{ margin: '16px 0 8px', fontSize: 15 }}>{tr('Tvoje tréninková tempa')}</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, fontSize: 14 }}>
        <div><b>{tr('Klidný běh')}</b><br />{fmtPace(P.easy[0])}–{fmtPace(P.easy[1])} /km</div>
        <div><b>{tr('Maratonské')}</b><br />{fmtPace(P.marathon)} /km</div>
        <div><b>{tr('Tempo (práh)')}</b><br />{fmtPace(P.threshold)} /km</div>
        <div><b>{tr('Intervaly')}</b><br />{fmtPace(P.interval)} /km</div>
      </div>
    </div>}

    <div style={BOX}>
      <h2 style={H}>{tr('Doporučený trénink na příštích 7 dní')}</h2>
      {nextRace && nextRace.tracks.length > 1 && onDist && <div className="tpick" style={{ margin: '0 0 10px' }}><span>{tr('Na')} {nextRace.name} {tr('poběžím')}:</span>{nextRace.tracks.map((k) => <button key={k} className={nextRace.distance === k ? 'on' : ''} aria-pressed={nextRace.distance === k} onClick={() => onDist(nextRace.id, k)}>{String(k).replace('.', ',')} km</button>)}</div>}
      <p style={{ margin: '0 0 12px', fontSize: 14.5, lineHeight: 1.55 }}>{tr(A.plan.note)} <b>{tr('Celkem cca ')}{A.plan.totalKm} km.</b></p>
      {!nextRace && <p style={{ margin: '0 0 12px', fontSize: 13.5, color: '#4A4F56' }}>{tr('Tip: ulož si závod do Mého kalendáře a plán se mu přizpůsobí.')} <a href="/" onClick={(e) => { e.preventDefault(); go('/') }}>{tr('Najít závod')}</a></p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {A.plan.days.map((d) => <div key={d.date} style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: '10px 12px', borderRadius: 10, background: d.s ? (d.s.type === 'Závod' ? '#FCE9DD' : '#F5F4EF') : 'transparent', border: d.s ? 0 : '1px dashed #E2E0D8' }}>
          <span style={{ width: 86, flex: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}>{tr(DOWS[d.dow])} {Number(d.date.slice(8))}. {Number(d.date.slice(5, 7))}.</span>
          {d.s ? <span style={{ fontSize: 14.5 }}><b>{tr(d.s.type)}</b>{d.s.km ? ' · ' + String(d.s.km).replace('.', ',') + ' km' : ''}<br /><span style={{ color: '#4A4F56' }}>{d.s.desc}</span></span> : <span style={{ color: '#5A5F66' }}>{tr('Volno nebo protažení / posilování')}</span>}
        </div>)}
      </div>
    </div>
  </>)
}
