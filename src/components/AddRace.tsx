// @ts-nocheck
import { useEffect, useRef, useState } from 'react'
import { tr } from '../lib/i18n'
import { RACES, SURFS } from '../data/races'
import { supabase } from '../lib/auth'
import { parseRace, parseKm, pdfText, norm } from '../lib/extract'

const TODAY = new Date().toISOString().slice(0, 10)
const MAPY = import.meta.env.VITE_MAPY_API_KEY
const KRAJ = (n) => (n || '').replace(/^kraj /i, '').replace(/^hlavní město /i, '').replace(/ kraj$/i, '') // Mapy.cz: „kraj Hlavní město Praha“, „Kraj Vysočina“, „Liberecký kraj“
async function suggest(q) {
  if (!MAPY || q.trim().length < 2) return []
  try {
    const r = await fetch('https://api.mapy.cz/v1/suggest?lang=cs&limit=10&type=regional.municipality&type=regional.municipality_part&type=poi&locality=cz&query=' + encodeURIComponent(q) + '&apikey=' + MAPY)
    const j = await r.json()
    const out = []
    for (const it of j.items || []) {
      const reg = (it.regionalStructure || []).filter((x) => x.type === 'regional.region').map((x) => x.name)
      const okres = reg.find((x) => /^okres /.test(x)) || ''; const kraj = KRAJ(reg.find((x) => !/^okres /.test(x)) || '')
      const poi = it.type === 'poi'
      if (!kraj || (poi && /stanice|zastávk|nádraží|parkov|obchod|restaurac|hotel|penzion/i.test(it.label || ''))) continue
      const obec = ((it.regionalStructure || []).filter((x) => x.type === 'regional.municipality').pop() || {}).name || ''
      const g = { name: it.name, lat: it.position.lat, lon: it.position.lon, region: kraj, place: poi && obec && !norm(it.name).includes(norm(obec)) ? obec + ' – ' + it.name.replace(/ \(\d+ m\)$/, '') : it.name, label: [it.type !== 'regional.municipality' && obec !== it.name ? obec : '', okres && !/Hlavní město/i.test(okres) ? okres : kraj].filter(Boolean).join(', ') }
      if (!out.some((x) => x.name === g.name && Math.abs(x.lat - g.lat) < 0.02 && Math.abs(x.lon - g.lon) < 0.02)) out.push(g) // část obce se stejným jménem jako obec
    }
    return out.slice(0, 7)
  } catch { return [] }
}

import { rowToRace, pdfUrl } from '../lib/rowToRace' // jen „export … from“ by funkci v tomhle souboru nezpřístupnil

const MAXPDF = 8 * 1024 * 1024 // stejný limit má úložiště
const REGIONS = ['Praha', 'Středočeský', 'Jihočeský', 'Plzeňský', 'Karlovarský', 'Ústecký', 'Liberecký', 'Královéhradecký', 'Pardubický', 'Vysočina', 'Jihomoravský', 'Olomoucký', 'Zlínský', 'Moravskoslezský'] // jiný kraj databáze odmítne
function nearestRegion(lat, lon) {
  let best = 'Středočeský', bd = 1e9
  RACES.forEach((r) => { const d = (r.lat - lat) ** 2 + ((r.lon - lon) * 0.65) ** 2; if (d < bd) { bd = d; best = r.region } })
  return best
}

const GENERIC = new Set(['beh', 'behu', 'bezecky', 'zavod', 'run', 'race', 'trail', 'cross', 'kros', 'mikulassky', 'vanocni', 'silvestrovsky', 'stepansky', 'novorocni', 'adventni', 'velikonocni', 'jarni', 'letni', 'podzimni', 'zimni', 'nocni', 'pulmaraton', 'maraton', 'desitka', 'petka', 'memorial', 'cena', 'velka', 'mala', 'pohar', 'night', 'winter', 'christmas', 'olympijsky', 'lesni', 'okolo', 'kolem', 'rocnik', '2026', '2027'])
const toks = (s, place) => { const pl = new Set(norm(place).split(/[^a-z0-9]+/)); return new Set(norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !GENERIC.has(w) && !pl.has(w) && !/^\d+$/.test(w))) }
const km = (a, b) => { const R = 6371, t = Math.PI / 180; const x = Math.sin((b[0] - a[0]) * t / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin((b[1] - a[1]) * t / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)) }
/** Stejný závod = do 1 dne od sebe, do 20 km od sebe a shodné výrazné slovo v názvu (nebo stejný web). */
export function findDup(d, pos) {
  if (!d.from) return null
  const a = toks(d.name, d.place)
  const host = (u) => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, '') } catch { return '' } }
  const hw = host(d.web || '')
  return RACES.find((r) => {
    const dd = Math.abs((new Date(r.from) - new Date(d.from)) / 864e5)
    if (dd > 1) return false
    if (hw && hw.includes('/') && host(r.web || '') === hw) return true
    if (pos && km(pos, [r.lat, r.lon]) > 20) return false
    if (!pos && d.place && !norm(r.place).includes(norm(d.place)) && !norm(d.place).includes(norm(r.place.split(/ [–-] /)[0]))) return false
    const b = toks(r.name, r.place); const c = [...a].filter((x) => b.has(x)).length
    if (!a.size || !b.size) return dd === 0 // obecný název na stejném místě a ve stejný den
    return c / Math.min(a.size, b.size) >= 0.5
  }) || null
}

function F({ label, children, hint }) { return <div className="fld"><label>{label}{hint && <span style={{ fontWeight: 400, color: '#5A5F66' }}> · {hint}</span>}</label>{children}</div> }

// čas pro <input type="time"> („9:00“ → „09:00“); nesmysl → prázdné
const hm = (v) => { const m = String(v || '').match(/^(\d{1,2})[:.](\d{2})/); return m && +m[1] < 24 && +m[2] < 60 ? m[1].padStart(2, '0') + ':' + m[2] : '' }

const fromRow = (x) => ({ name: x.name, from: x.date_from, to: x.date_to || '', place: x.place, geo: { name: x.place, place: x.place, lat: x.lat, lon: x.lon, region: x.region }, distText: (x.distances || []).map(Number).join(', ').replace(/\./g, ','), start: x.start_time || '', web: x.web || '', reg: x.reg || '', surface: x.surface || 'neuvedeno', found: [] })

// edit = řádek z user_races → formulář upravuje vlastní závod (smí jen ten, kdo ho přidal – hlídá i databáze)
export default function AddRace({ onClose, onAdded, onDeleted, placeNames, cities, user, edit = null, onLogin }) {
  const real = !!user && user.method !== 'demo'
  const [row0, setRow0] = useState(edit)
  const [del, setDel] = useState(false)
  const [step, setStep] = useState(edit ? 'form' : 'input')
  const hp = useRef(null)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [d, setD] = useState(edit ? fromRow(edit) : null)
  const [kind, setKind] = useState('url')
  const [dup, setDup] = useState(null)
  const set = (o) => setD((p) => ({ ...p, ...o }))
  const [sugs, setSugs] = useState([])
  // propozice: file = nově vybraný soubor, pdf = už uložený (jméno v úložišti)
  const [file, setFile] = useState(null)
  const [pdf, setPdf] = useState(edit ? edit.pdf || null : null)
  const tmr = useRef(null)
  const typePlace = (v) => { set({ place: v, geo: null }); clearTimeout(tmr.current); tmr.current = setTimeout(async () => setSugs(await suggest(v)), 250) } // nabídneme vždy – stejných názvů bývá víc (Tábor, Lhota…)
  useEffect(() => () => clearTimeout(tmr.current), [])

  async function fromSource(src, k) {
    const r = parseRace(src, placeNames, TODAY)
    let s = r.placeHint ? await suggest(r.placeHint) : []
    if (s.length) r.place = r.placeHint
    else if (r.place) s = await suggest(r.place)
    setKind(k); setD({ ...r, distText: r.distances.join(', ').replace(/\./g, ',') }); setDup(findDup(r, r.place && cities[r.place])); setStep('form')
    setSugs(s) // místo z textu je jen odhad, potvrdí ho člověk
  }
  async function loadUrl() {
    setErr(''); const u = url.trim()
    if (!/^https?:\/\//i.test(u)) return setErr(tr('Vlož celou adresu, např. https://www.mujzavod.cz'))
    if (/facebook\.com|fb\.me/i.test(u)) setErr(tr('Facebook bez přihlášení obsah neukáže – údaje nejspíš budeš muset doplnit ručně.'))
    setBusy(true)
    try {
      const r = await fetch('/api/extract?url=' + encodeURIComponent(u))
      if ((r.headers.get('content-type') || '').includes('pdf')) { const b = await r.arrayBuffer(); if (b.byteLength <= MAXPDF) setFile(new File([b], 'propozice.pdf', { type: 'application/pdf' })); const t = await pdfText(new Uint8Array(b)); await fromSource({ text: t, url: u }, 'pdf') }
      else { const j = await r.json(); if (j.error) { setErr(j.error); setBusy(false); return } await fromSource(j, 'url') }
    } catch { setErr(tr('Stránku se nepodařilo načíst. Zkus nahrát propozice v PDF.')) }
    setBusy(false)
  }
  /** Zkontroluje soubor (přípona, velikost, skutečné PDF) a připojí ho k závodu. */
  async function pickPdf(f) {
    if (!f) return false
    setErr('')
    if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) { setErr(tr('Propozice zatím umím jen v PDF.')); return false }
    if (f.size > MAXPDF) { setErr(tr('Soubor je větší než 8 MB.')); return false }
    const head = new TextDecoder('latin1').decode(await f.slice(0, 1024).arrayBuffer())
    if (!head.includes('%PDF-')) { setErr(tr('PDF se nepodařilo přečíst.')); return false }
    setFile(f); return true
  }
  /** Nahraje vybrané propozice; vrací jméno souboru v úložišti. */
  async function upload() {
    const name = crypto.randomUUID() + '.pdf'
    const { error } = await supabase.storage.from('propozice').upload(name, new Blob([file], { type: 'application/pdf' }), { contentType: 'application/pdf', cacheControl: '31536000' })
    if (error) throw error
    setPdf(name); setFile(null)
    return name
  }
  async function loadFile(f) {
    if (!f) return
    setErr('')
    if (!(await pickPdf(f))) return
    setBusy(true)
    try { const t = await pdfText(new Uint8Array(await f.arrayBuffer())); if (t.replace(/\s/g, '').length < 40) setErr(tr('PDF neobsahuje text (asi je to sken) – údaje doplň ručně.')); await fromSource({ text: t, url: '' }, 'pdf') } catch { setErr(tr('PDF se nepodařilo přečíst.')) }
    setBusy(false)
  }
  async function save(force) {
    setErr('')
    const name = (d.name || '').trim(); const place = (d.place || '').trim()
    const c = d.geo ? [d.geo.lat, d.geo.lon] : cities[place]
    if (name.length < 3) return setErr(tr('Doplň název závodu.'))
    if (!d.from || (d.from < TODAY && !(row0 && d.from === row0.date_from))) return setErr(tr('Doplň datum závodu (v budoucnu).'))
    if (!d.geo && sugs.length) return setErr(tr('Potvrď místo: klepni na správnou obec v nabídce pod políčkem.'))
    if (!c) return setErr(tr('Vyber místo z nabídky (začni psát název obce a klepni na ni).'))
    const distances = parseKm(d.distText)
    const dp = force || row0 ? null : findDup({ ...d, name, place }, c)
    if (dp) { setDup(dp); return setErr(tr('Tenhle závod už v kalendáři máme – díky! Pokud jde o jiný závod, klikni na „Je to jiný závod“.')) }
    if (!supabase) return setErr(tr('Přidávání závodů funguje jen na ostrém webu.'))
    if (hp.current && hp.current.value) return setStep('done')
    const LK = 'startovka.adds'; let log = []
    try { log = JSON.parse(localStorage.getItem(LK) || '[]').filter((t) => t > Date.now() - 36e5) } catch { /* ignore */ }
    if (!row0 && log.length >= 6) return setErr(tr('Za poslední hodinu jsi přidal(a) hodně závodů – další zkus prosím později.'))
    setBusy(true)
    let pdfName = pdf
    if (file) { try { pdfName = await upload() } catch { setBusy(false); return setErr(tr('Propozice se nepodařilo nahrát. Zkus to znovu, nebo soubor odeber a závod ulož bez něj.')) } }
    const row = { name, date_from: d.from, date_to: d.to || null, place, region: d.geo && REGIONS.includes(d.geo.region) ? d.geo.region : nearestRegion(c[0], c[1]), lat: c[0], lon: c[1], distances, surface: d.surface || 'neuvedeno', start_time: hm(d.start) || null, web: /^https?:\/\//.test(d.web || '') ? d.web : null, reg: /^https?:\/\//.test(d.reg || '') ? d.reg : null, source_url: kind === 'url' ? url.trim() : null, source_kind: kind, pdf: pdfName, submitter: real ? user.id : null }
    if (row0) { delete row.source_url; delete row.source_kind; delete row.submitter }
    const { data, error } = row0 ? await supabase.from('user_races').update(row).eq('id', row0.id).select().single() : await supabase.from('user_races').insert(row).select().single()
    setBusy(false)
    if (error) return setErr(/row-level security/i.test(error.message) ? tr('Závod se nepodařilo uložit. Zkontroluj datum (nejvýš 2 roky dopředu) a místo. Když to nepomůže, obnov stránku a zkus to znovu.') : tr('Uložení se nepovedlo: ') + error.message)
    if (!row0) try { localStorage.setItem(LK, JSON.stringify([...log, Date.now()])) } catch { /* ignore */ }
    setRow0(data); setStep('done'); onAdded(rowToRace(data))
  }
  async function remove() {
    setErr(''); setBusy(true)
    const { error } = await supabase.from('user_races').update({ hidden: true }).eq('id', row0.id)
    setBusy(false)
    if (error) return setErr(/row-level security/i.test(error.message) ? tr('Závod se nepodařilo smazat. Obnov stránku a zkus to znovu, nebo napiš na ahoj@rundar.run.') : tr('Smazání se nepovedlo: ') + error.message)
    onDeleted && onDeleted('u-' + row0.id); onClose()
  }

  const ok = (k) => d && d.found && d.found.includes(k)

  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose() }} style={{ position: 'fixed', inset: 0, background: 'rgba(21,23,26,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12, zIndex: 70 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="addTitle" style={{ background: '#FFFFFF', borderRadius: 16, maxWidth: 520, width: '100%', padding: 22, display: 'flex', flexDirection: 'column', gap: 14, maxHeight: '94vh', overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 id="addTitle" style={{ margin: 0, fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 23 }}>{step === 'done' ? tr('Závod je v kalendáři') : row0 ? tr('Upravit závod') : tr('Přidat závod')}</h2>
            <p style={{ margin: '6px 0 0', fontSize: 14, color: '#4A4F56', lineHeight: 1.5 }}>{step === 'input' ? tr('Stačí odkaz na web závodu nebo propozice v PDF. Údaje vyplním sám, ty je jen zkontroluješ.') : step === 'form' ? row0 ? tr('Změny uvidí všichni hned po uložení.') : (kind === 'manual' ? tr('Vyplň základní údaje – stačí název, datum a místo.') : tr('Takhle jsem to přečetl. Oprav, co nesedí, a ulož.')) : tr('Díky! Závod uvidí všichni hned teď.')}</p>
          </div>
          <button className="xbtn" onClick={onClose} aria-label={tr('Zavřít')}>✕</button>
        </div>

        {step === 'input' && <>
          <F label="Web závodu nebo odkaz na propozice">
            <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') loadUrl() }} placeholder={tr('https://www.mujzavod.cz')} autoFocus />
          </F>
          <button className="btn" disabled={busy} onClick={loadUrl} style={{ minHeight: 46 }}>{busy ? tr('Čtu stránku…') : tr('Načíst údaje')}</button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#5A5F66', fontSize: 13 }}><span style={{ flex: 1, height: 1, background: '#E2E0D8' }} />{tr('nebo')}<span style={{ flex: 1, height: 1, background: '#E2E0D8' }} /></div>
          <label className="ghost" style={{ minHeight: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            Nahrát propozice (PDF)
            <input type="file" accept="application/pdf,.pdf" onChange={(e) => loadFile(e.target.files[0])} style={{ display: 'none' }} />
          </label>
          <button className="linkbtn" style={{ alignSelf: 'center', fontWeight: 500, fontSize: 13 }} onClick={() => { setKind('manual'); setD({ name: '', from: '', to: '', place: '', distText: '', start: '', web: '', reg: '', surface: 'neuvedeno', found: [] }); setStep('form') }}>Vyplnit ručně</button>
        </>}

        {step === 'form' && d && <>
          {dup && <div style={{ background: '#FCE9DD', borderRadius: 10, padding: '10px 12px', fontSize: 14, color: '#7C2D12' }}>{tr('Podobný závod už v kalendáři je:')} <b>{dup.name}</b> ({dup.from.split('-').reverse().join('. ')}, {dup.place}). Pokud jde o stejný závod, nemusíš nic přidávat.</div>}
          <F label="Název závodu" hint={ok('name') ? tr('načteno') : d.name ? '' : tr('doplň')}><input type="text" value={d.name} onChange={(e) => set({ name: e.target.value })} /></F>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 10 }}>
            <F label="Datum" hint={ok('from') ? tr('načteno') : d.from ? '' : tr('doplň')}><input type="date" value={d.from} min={row0 && row0.date_from < TODAY ? row0.date_from : TODAY} onChange={(e) => set({ from: e.target.value })} /></F>
            <F label="Start" hint="nepovinné"><input type="time" value={hm(d.start)} onChange={(e) => set({ start: e.target.value })} /></F>
          </div>
          <F label="Místo (obec)" hint={ok('place') ? tr('načteno') : 'vyber ze seznamu'}><input type="text" list="mista-add" value={d.place} onChange={(e) => typePlace(e.target.value)} placeholder={tr('začni psát, např. Turnov')} autoComplete="off" /><datalist id="mista-add">{placeNames.map((p) => <option key={p} value={p} />)}</datalist>
            {!d.geo && sugs.length > 0 && <span style={{ fontSize: 13, color: '#7C2D12', fontWeight: 600 }}>{tr('Které místo to je? Klepni na správné:')}</span>}
            {sugs.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{sugs.map((g) => <button key={g.name + g.lat} type="button" className="chip" style={{ minHeight: 34, fontSize: 13, padding: '2px 10px' }} onClick={() => { set({ place: g.place, geo: g }); setSugs([]); setErr('') }}>{g.name}<span style={{ color: '#5A5F66', marginLeft: 4 }}>{g.label}</span></button>)}</div>}
            {d.geo && <span style={{ fontSize: 12.5, color: '#24502F' }}>✓ {d.geo.place}{d.geo.label ? ' (' + d.geo.label + ')' : ''}, {d.geo.region} · <button type="button" className="linkbtn" style={{ fontSize: 12.5 }} onClick={async () => { const q = d.place.split(' – ').pop(); set({ geo: null, place: q }); setSugs(await suggest(q)) }}>{tr('Jiné místo')}</button></span>}</F>
          <F label="Tratě v km" hint={ok('distances') ? tr('načteno') : tr('např. 5, 10, 21,1')}><input type="text" value={d.distText} onChange={(e) => set({ distText: e.target.value })} />{parseKm(d.distText).length > 0 && <span style={{ fontSize: 12.5, color: '#24502F' }}>✓ {parseKm(d.distText).map((x) => String(x).replace('.', ',') + ' km').join(' · ')}</span>}</F>
          <F label="Povrch"><select value={d.surface} onChange={(e) => set({ surface: e.target.value })}>{SURFS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></F>
          <F label="Web závodu" hint="nepovinné"><input type="text" value={d.web} onChange={(e) => set({ web: e.target.value })} placeholder={tr('https://')} /></F>
          <F label="Odkaz na přihlášky" hint={ok('reg') ? tr('načteno') : tr('nepovinné')}><input type="text" value={d.reg} onChange={(e) => set({ reg: e.target.value })} placeholder={tr('https://')} /></F>
          <F label={tr('Propozice (PDF)')} hint={tr('nepovinné')}>
            {file || pdf ? <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 14 }}>
              {file ? <span style={{ color: '#24502F', overflowWrap: 'anywhere' }}>📄 {file.name}</span> : <a href={pdfUrl(pdf)} target="_blank" rel="noopener">📄 {tr('Zobrazit uložené propozice')}</a>}
              <button type="button" className="linkbtn" style={{ fontSize: 13 }} onClick={() => { if (file) setFile(null); else setPdf(null) }}>{tr('Odebrat')}</button>
            </div> : <label className="ghost" style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>{tr('Připojit PDF')}
              <input type="file" accept="application/pdf,.pdf" onChange={(e) => { pickPdf(e.target.files[0]); e.target.value = '' }} style={{ display: 'none' }} />
            </label>}
            {file && <span style={{ fontSize: 12.5, color: '#5A5F66' }}>{tr('Soubor uvidí u závodu všichni.')}</span>}
          </F>
          <input ref={hp} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }} />
          <button className="btn" disabled={busy} onClick={() => save(false)} style={{ minHeight: 46 }}>{busy ? tr('Ukládám…') : row0 ? tr('Uložit změny') : tr('Přidat do kalendáře')}</button>
          {!row0 && !real && <p style={{ margin: 0, fontSize: 13, color: '#5A5F66', lineHeight: 1.5 }}>{tr('Tip: když se nejdřív přihlásíš, půjde závod později upravit nebo smazat.')}{onLogin && <> <button type="button" className="linkbtn" style={{ fontSize: 13 }} onClick={onLogin}>{tr('Přihlásit')}</button></>}</p>}
          {dup && <button className="ghost" disabled={busy} onClick={() => save(true)} style={{ minHeight: 42 }}>Je to jiný závod – přidat</button>}
          {row0 && real && <button className="linkbtn" disabled={busy} style={{ alignSelf: 'center', fontWeight: 500, fontSize: 13, color: '#B42318' }} onClick={() => (del ? remove() : setDel(true))}>{del ? tr('Opravdu smazat závod z kalendáře?') : tr('Smazat závod')}</button>}
          {!row0 && <button className="linkbtn" style={{ alignSelf: 'center', fontWeight: 500, fontSize: 13 }} onClick={() => { setStep('input'); setErr(''); setFile(null); setDup(null) }}>Zpět</button>}
        </>}

        {step === 'done' && <>
          {row0 && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}><b>{row0.name}</b><br />{row0.date_from.split('-').reverse().map(Number).join('. ')} · 📍 {row0.place}, {row0.region}</p>}
          <button className="btn" onClick={onClose} style={{ minHeight: 46 }}>{tr('Hotovo')}</button>
          {real && row0 ? <button className="ghost" onClick={() => { setD(fromRow(row0)); setSugs([]); setDup(null); setStep('form') }} style={{ minHeight: 42 }}>{tr('Něco nesedí – upravit')}</button>
            : <p style={{ margin: 0, fontSize: 13, color: '#5A5F66', lineHeight: 1.5 }}>{tr('Něco nesedí? U závodu klikni na „Nahlásit chybu“ a opravíme to.')}</p>}
        </>}
        {err && <p role="alert" style={{ margin: 0, fontSize: 14, color: '#B42318' }}>{err}</p>}
      </div>
    </div>
  )
}
