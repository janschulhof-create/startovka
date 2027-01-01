// @ts-nocheck
import { useEffect, useMemo, useState, lazy, Suspense } from 'react'
import { navLink, mapyUrl, googleUrl, wazeUrl } from './lib/nav'
import { tr, getLang, setLangGlobal } from './lib/i18n'
import {
  RACES, HOME, MON, DOW, DISTS, SURFS, SURFLAB, TERR, FLAGS, SERIES, PLATS, STATUS, RADII, KRAJE, KMP, TERRLAB, PAGE,
  regionLabel, terrainOf, hasFlag, fmtKm, hasReg, resultLink,
} from './data/races'
import {
  DEMO, currentUser, onAuthChange, signInProvider, signUpEmail, signInEmail, resetPassword, signOut,
  loadSaved, setSaved, loadSavedDist, setSavedDist, setPendingSave, takePendingSave, RECOVERY, updatePassword, loadResults, saveResult,
} from './lib/auth'
import { downloadIcs } from './lib/ics'
const MapView = lazy(() => import('./components/MapView'))
import { rowToRace } from './lib/rowToRace'
const AddRace = lazy(() => import('./components/AddRace'))
import MyResult from './components/MyResult'
const Landing = lazy(() => import('./components/Landing'))
const Guides = lazy(() => import('./components/Guides'))
const AddResults = lazy(() => import('./components/AddResults'))
const InviteCard = lazy(() => import('./components/InviteCard'))
import ResultAsk from './components/ResultAsk'
import { regionPath, monthPath, monthName } from './lib/landing'
const Training = lazy(() => import('./components/Training'))
import Featured, { RECOMMENDED, ForYou, FORYOU } from './components/Featured'
const Profile = lazy(() => import('./components/Profile'))
import TrackPick from './components/TrackPick'
import { recommend } from './lib/recommend'
const BlogList = lazy(() => import('./components/Blog').then((m) => ({ default: m.BlogList })))
const BlogPost = lazy(() => import('./components/Blog').then((m) => ({ default: m.BlogPost })))
import { supabase } from './lib/auth'
import { applyFeed } from './lib/feed'
import { describeRace } from './lib/describe'
import { StaticPage, RaceDetail, ReportModal, ContactModal, Footer, shareRace, loadReports, loadCounts, raceUrl } from './components/Pages'

const INITIAL = {
  q: '', radius: 0, dist: [], surf: [], terrain: 'vse', regions: [], kmMin: '', kmMax: '', flags: [], series: [], plats: [], status: [],
  regOnly: false, month: '', sort: 'datum', view: 'seznam', limit: PAGE,
  types: [], who: [], dateFrom: '', dateTo: '', distC: '', tol: 2,
}

const MONFULL = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'].map((m) => tr(m))
const QTYPES = [
  { id: 'silnice', label: tr('Silnice'), test: (r) => r.surface === 'silnice' },
  { id: 'trail', label: tr('Trail / kros'), test: (r) => r.surface === 'trail' },
  { id: 'vrch', label: tr('Běh do vrchu'), test: (r) => r.surface === 'vrch' },
  { id: 'smiseny', label: tr('Smíšený terén'), test: (r) => r.surface === 'smiseny' },
  { id: 'OCR', label: tr('Překážkový (OCR)'), test: (r) => r.surface === 'OCR' },
  { id: 'stafety', label: tr('Štafety'), test: (r) => hasFlag(r, 'stafety') },
  { id: 'nocni', label: tr('Noční běh'), test: (r) => hasFlag(r, 'nocni') },
  { id: 'ultra', label: tr('Ultra'), test: (r) => r.tracks.some((t) => t[0] > 42.5) },
]
const QWHO = [
  { id: 'kids', label: tr('Pro děti'), test: (r) => r.kids },
  { id: 'pes', label: tr('Se psem'), test: (r) => hasFlag(r, 'pes') },
  { id: 'reg', label: tr('Online přihláška'), test: (r) => hasReg(r) },
  { id: 'ofic', label: tr('Ověřený termín'), test: (r) => r.status === 'oficialni' },
]
const isoD = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
function today0() { const t = new Date(); t.setHours(12, 0, 0, 0); return t }
function weekend(offset) { const t = today0(); const day = t.getDay(); if (day === 0) { const sat = addD(t, -1 + offset * 7); return [isoD(offset ? sat : t), isoD(addD(sat, 1))] } const sat = addD(t, 6 - day + offset * 7); return [isoD(sat), isoD(addD(sat, 1))] }
const QUOTES = [
  [tr('Každý cíl začíná na startovní čáře.'), tr('Najdi tu svoji – od lesních krosů po maraton, kousek od domu i na druhém konci republiky.')],
  [tr('Nečekej na motivaci. Přihlas se na závod.'), tr('Datum v kalendáři dělá z tréninku plán. Vyber si start a zbytek přijde sám.')],
  [tr('Kilometry se nedají koupit. Dají se jen naběhat.'), tr('Závody po celém Česku na jednom místě – s přihláškou, navigací i výsledky.')],
  [tr('Dnes trénink, v sobotu startovka.'), tr('Najdi závod na víkend, ulož si ho do kalendáře a jdi do toho.')],
  [tr('Běž svůj závod.'), tr('Krátký, dlouhý, po silnici nebo lesem. Tady najdeš ten pravý.')],
  [tr('Nejtěžší je vyběhnout ze dveří.'), tr('Závod ti najdeme my – blízko, ve správný den a na správnou vzdálenost.')],
]
const switchLang = (l) => { if (l !== getLang()) { setLangGlobal(l); window.location.reload() } }
const QUOTE = QUOTES[Math.floor(Date.now() / 864e5) % QUOTES.length]
const TODAY = isoD(today0())
const isPast = (r) => (r.to || r.from) < TODAY
const RES_FROM = isoD(addD(today0(), -35))
function weekLabel(iso) {
  const d = new Date(iso + 'T12:00:00'); const dow = (d.getDay() + 6) % 7
  const mon = addD(d, -dow), sun = addD(mon, 6)
  const f = (x) => x.getDate() + '. ' + (x.getMonth() + 1) + '.'
  return { key: isoD(mon), label: (dow >= 5 ? tr('Víkend ') + f(addD(mon, 5)) + '–' + f(sun) : tr('Týden ') + f(mon) + '–' + f(sun)) }
}
// Zapnutí poskytovatelé, např. VITE_AUTH_PROVIDERS=google,apple,seznam (bez nastavení jen e-mail)
const PROVIDERS = String(import.meta.env.VITE_AUTH_PROVIDERS || (import.meta.env.VITE_AUTH_GOOGLE === '1' ? 'google' : '')).split(',').map((x) => x.trim()).filter((x) => ['google', 'apple', 'seznam'].includes(x))
const PLABEL = { google: 'Google', apple: 'Apple', seznam: 'Seznam' }
const QWHEN_RES = [
  { id: 'vcera', label: tr('Včera'), range: () => { const y = isoD(addD(today0(), -1)); return [y, y] } },
  { id: 'minuly', label: tr('Minulý víkend'), range: () => weekend(-1) },
  { id: 't7', label: tr('Posledních 7 dní'), range: () => [isoD(addD(today0(), -7)), isoD(addD(today0(), -1))] },
  { id: 't30', label: tr('Posledních 30 dní'), range: () => [isoD(addD(today0(), -30)), isoD(addD(today0(), -1))] },
]
const QWHEN = [
  { id: 'dnes', label: tr('Dnes'), range: () => { const t = isoD(today0()); return [t, t] } },
  { id: 'zitra', label: tr('Zítra'), range: () => { const t = isoD(addD(today0(), 1)); return [t, t] } },
  { id: 'vikend', label: tr('Tento víkend'), range: () => weekend(0) },
  { id: 'pristi', label: tr('Příští víkend'), range: () => weekend(1) },
]
const DCENT = [{ v: 5, l: tr('5 km') }, { v: 10, l: tr('10 km') }, { v: 15, l: tr('15 km') }, { v: 21.1, l: tr('Půlmaraton') }, { v: 30, l: tr('30 km') }, { v: 42.2, l: tr('Maraton') }, { v: 'ultra', l: tr('Ultra 50+') }]
const TOLS = [{ v: 0.5, l: tr('přesně') }, { v: 2, l: tr('± 2 km') }, { v: 5, l: tr('± 5 km') }, { v: 10, l: tr('± 10 km') }]
const r1 = (x) => Math.round(x * 10) / 10
const CITIES = { 'Praha': [50.087, 14.421], 'Brno': [49.195, 16.608], 'Ostrava': [49.835, 18.292], 'Plzeň': [49.747, 13.378], 'Liberec': [50.767, 15.056], 'Olomouc': [49.594, 17.251], 'České Budějovice': [48.975, 14.474], 'Hradec Králové': [50.209, 15.832], 'Ústí nad Labem': [50.661, 14.032], 'Pardubice': [50.034, 15.781], 'Zlín': [49.226, 17.667], 'Jihlava': [49.396, 15.591], 'Karlovy Vary': [50.231, 12.871], 'Jablonec nad Nisou': [50.724, 15.171], 'Turnov': [50.587, 15.157], 'Mladá Boleslav': [50.411, 14.903], 'Kladno': [50.147, 14.103], 'Most': [50.503, 13.636], 'Opava': [49.938, 17.902], 'Frýdek-Místek': [49.683, 18.350], 'Teplice': [50.640, 13.825], 'Děčín': [50.773, 14.196], 'Chomutov': [50.460, 13.418], 'Karviná': [49.854, 18.543], 'Havířov': [49.780, 18.430], 'Prostějov': [49.472, 17.111], 'Přerov': [49.455, 17.451], 'Třebíč': [49.215, 15.882], 'Tábor': [49.414, 14.658], 'Kolín': [50.028, 15.200], 'Trutnov': [50.561, 15.913], 'Semily': [50.602, 15.335], 'Jičín': [50.437, 15.352], 'Česká Lípa': [50.686, 14.538], 'Znojmo': [48.856, 16.049], 'Písek': [49.309, 14.148], 'Příbram': [49.690, 14.010], 'Cheb': [50.080, 12.374], 'Náchod': [50.417, 16.163], 'Vsetín': [49.339, 17.996] }
RACES.forEach((r) => { const k = r.place.split(/ [–-] /)[0]; if (!CITIES[k]) CITIES[k] = [r.lat, r.lon] })
const PLACE_NAMES = Object.keys(CITIES).sort((a, b) => a.localeCompare(b, 'cs'))
const norm = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
function findPlace(q) {
  const n = norm(q || '')
  if (n) { const exact = PLACE_NAMES.find((p) => norm(p) === n) || PLACE_NAMES.find((p) => norm(p).startsWith(n)); if (exact) return { name: exact, lat: CITIES[exact][0], lon: CITIES[exact][1], found: true } }
  return { name: 'Praha', lat: HOME.lat, lon: HOME.lon, found: false }
}
function kmFrom(h, r) { const R0 = 6371, t = Math.PI / 180; const dLat = (r.lat - h.lat) * t, dLon = (r.lon - h.lon) * t; const a = Math.sin(dLat / 2) ** 2 + Math.cos(h.lat * t) * Math.cos(r.lat * t) * Math.sin(dLon / 2) ** 2; return Math.round(2 * R0 * Math.asin(Math.sqrt(a)) * 1.3 / 5) * 5 }

const QPATHS = {
  silnice: <path d="M8 3L5 21M16 3l3 18M12 5v2M12 11v2M12 17v2" />,
  trail: <path d="M3 20l6-10 4 6 3-4 5 8z" />,
  vrch: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  smiseny: <><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></>,
  OCR: <><path d="M4 20V8h16v12M4 12h16M4 16h16M9 8v4M15 12v4M9 16v4" /></>,
  stafety: <><circle cx="9" cy="7" r="3" /><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.5a3 3 0 0 1 0 6M21 21v-2a4 4 0 0 0-3-3.9" /></>,
  nocni: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  ultra: <path d="M12 12c-2-3-4-4.5-6-4.5a4.5 4.5 0 0 0 0 9c2 0 4-1.5 6-4.5zm0 0c2 3 4 4.5 6 4.5a4.5 4.5 0 0 0 0-9c-2 0-4 1.5-6 4.5z" />,
  kids: <><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5s1.3 1.8 3.5 1.8 3.5-1.8 3.5-1.8M9 9.5h.01M15 9.5h.01" /></>,
  pes: <><circle cx="6" cy="10" r="1.8" /><circle cx="10" cy="5.5" r="1.8" /><circle cx="14.5" cy="5.5" r="1.8" /><circle cx="18" cy="10" r="1.8" /><path d="M12 11c-3 0-6 4.5-6 7 0 1.6 1.4 2.5 3 2.5 1.3 0 2-.6 3-.6s1.7.6 3 .6c1.6 0 3-.9 3-2.5 0-2.5-3-7-6-7z" /></>,
  reg: <><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></>,
  ofic: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></>,
}
function QIcon({ id }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{QPATHS[id]}</svg> }

function Icon({ d, size = 15, w = 2 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
}

export default function App() {
  const [s, setS] = useState(INITIAL)
  const PREF = 'startovka.home'
  const pref0 = (() => { try { return JSON.parse(localStorage.getItem(PREF) || 'null') } catch { return null } })()
  const [loc, setLoc] = useState(pref0 && pref0.name ? pref0.name : 'Praha') // výchozí místo, dokud si člověk nezvolí svoje
  const [geo, setGeo] = useState(pref0 && pref0.geo ? pref0.geo : null)
  const [hasPref, setHasPref] = useState(!!pref0)
  const [geoMsg, setGeoMsg] = useState('')
  const [adv, setAdv] = useState(false)
  const MQ = '(max-width: 720px)'
  const [mob, setMob] = useState(() => typeof window !== 'undefined' && window.matchMedia(MQ).matches)
  useEffect(() => { const m = window.matchMedia(MQ); const f = () => setMob(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const [sheet, setSheet] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [editRow, setEditRow] = useState(null) // vlastní přidaný závod k úpravě
  const [ver, setVer] = useState(0)
  const putRace = (r) => { const i = RACES.findIndex((x) => x.id === r.id); if (i >= 0) RACES[i] = r; else RACES.push(r); setVer((v) => v + 1) }
  const dropRace = (id) => { const i = RACES.findIndex((x) => x.id === id); if (i >= 0) { RACES.splice(i, 1); setVer((v) => v + 1) } if (raceId === id) go('/') }
  // ověřený odkaz na výsledky má přednost před webem závodu
  const putResLink = (id, u) => { const r = RACES.find((x) => x.id === id); if (r && /^https?:\/\//.test(u)) { r.resUrl = u; delete r.resReady } }
  const addRaces = (list) => { let n = 0; list.forEach((r) => { if (!RACES.some((x) => x.id === r.id)) { RACES.push(r); n++ } }); if (n) setVer((v) => v + 1) }
  useEffect(() => {
    if (!supabase) return
    // nejdřív závody od běžců, pak termínovka ČAS – ta pozná stejný závod a nepřidá ho podruhé
    Promise.all([
      supabase.from('user_races').select('*').eq('hidden', false).gte('date_from', RES_FROM).limit(2000),
      supabase.from('race_feed').select('id,data').gte('data->>from', RES_FROM).limit(5000),
      supabase.from('race_result_links').select('race_id,url').order('approved_at').limit(1000),
    ]).then(([u, f, l]) => { if (u.data) addRaces(u.data.map(rowToRace)); if (f.data && applyFeed(RACES, f.data)) setVer((v) => v + 1); if (l.data && l.data.length) { l.data.forEach((x) => putResLink(x.race_id, x.url)); setVer((v) => v + 1) } })
  }, [])
  // ---- adresy (stránka závodu, statické stránky) ----
  const [path, setPath] = useState(() => (typeof location !== 'undefined' ? location.pathname : '/'))
  useEffect(() => { const f = () => setPath(location.pathname); window.addEventListener('popstate', f); return () => window.removeEventListener('popstate', f) }, [])
  const go = (p) => { if (p !== location.pathname) history.pushState(null, '', p); setPath(p); window.scrollTo(0, 0) }
  const raceId = (path.match(/^\/zavod\/([^/]+)\/?$/) || [])[1]
  const pageKind = (path.match(/^\/(o-projektu|ochrana-udaju|podminky|navody|trenink|blog)\/?$/) || [])[1]
  const blogSlug = (path.match(/^\/blog\/([^/]+)\/?$/) || [])[1]
  const routeRace = raceId ? RACES.find((x) => x.id === decodeURIComponent(raceId)) : null
  const landM = path.match(/^\/zavody(?:\/([^/]+))?\/?$/)
  const routed = !!(raceId || pageKind || blogSlug || landM)
  const [invite, setInvite] = useState(null)
  const [addRes, setAddRes] = useState(null)
  const [report, setReport] = useState(null)
  const [toastMsg, setToastMsg] = useState('')
  const toast = (m) => { setToastMsg(m); setTimeout(() => setToastMsg(''), 2600) }
  useEffect(() => { loadReports().then((ch) => { if (ch) setVer((v) => v + 1) }); loadCounts().then((ch) => { if (ch) setVer((v) => v + 1) }, () => {}) }, [ver > 0])
  useEffect(() => {
    if (routeRace) document.title = routeRace.name + ' – ' + routeRace.place.split(' – ')[0] + ' | Rundar'
    else if (!pageKind && !blogSlug && !landM) document.title = tr('Rundar – běžecké závody v Česku')
  }, [routeRace, pageKind])
  const nearbyOf = (r) => RACES.filter((x) => x.id !== r.id && !isPast(x) && !(x.user && x.reported >= 3)).map((x) => [x, kmFrom(r, x)]).filter((a) => a[1] <= 40).sort((a, b) => a[0].from.localeCompare(b[0].from)).slice(0, 6).map((a) => a[0])
  const cardProps = (r) => ({ own0: hasPref, onOpen: () => go(raceUrl(r)), onShare: () => shareRace(r, toast), onReport: () => setReport(r), onInvite: () => setInvite(r), onResults: () => setAddRes(r), onEdit: user && r.submitter && r.submitter === user.id ? () => setEditRow(r.row) : null })
  useEffect(() => { document.body.style.overflow = sheet ? 'hidden' : ''; return () => { document.body.style.overflow = '' } }, [sheet])
  const home = useMemo(() => geo ? { name: 'tvoje poloha (u ' + geo.near + ')', short: geo.near, lat: geo.lat, lon: geo.lon, found: true, geo: true } : findPlace(loc), [loc, geo])
  useEffect(() => {
    if (!hasPref) return
    try { if (geo) localStorage.setItem(PREF, JSON.stringify({ geo })); else if (home.found) localStorage.setItem(PREF, JSON.stringify({ name: home.name })) } catch { /* ignore */ }
  }, [geo, home, hasPref])
  const typeLoc = (v) => { setGeo(null); setLoc(v); setHasPref(true); setGeoMsg(''); set({}) }
  function useMyLocation() {
    if (!navigator.geolocation) { setGeoMsg(tr('Tento prohlížeč polohu nepodporuje – zadej město.')); return }
    setGeoMsg(tr('Zjišťuji polohu…'))
    navigator.geolocation.getCurrentPosition((p) => {
      const lat = p.coords.latitude, lon = p.coords.longitude
      let best = 'Praha', bd = 1e9
      PLACE_NAMES.forEach((n) => { const c = CITIES[n]; const d = (c[0] - lat) ** 2 + ((c[1] - lon) * 0.65) ** 2; if (d < bd) { bd = d; best = n } })
      setGeo({ lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000, near: best }); setLoc(best); setHasPref(true); setGeoMsg(''); set({})
    }, (e) => setGeoMsg(e.code === 1 ? tr('Přístup k poloze je zamítnutý – povol ho v prohlížeči, nebo zadej město.') : tr('Polohu se nepodařilo zjistit – zadej město.')), { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 })
  }
  const kmOf = (r) => kmFrom(home, r)
  const pickCenter = (v) => setS((p) => {
    if (p.distC === v) return { ...p, distC: '', kmMin: '', kmMax: '', limit: PAGE }
    if (v === 'ultra') return { ...p, distC: v, kmMin: '50', kmMax: '', limit: PAGE }
    return { ...p, distC: v, kmMin: String(Math.max(0, r1(v - p.tol))), kmMax: String(r1(v + p.tol)), limit: PAGE }
  })
  const setTol = (t) => setS((p) => (typeof p.distC === 'number' ? { ...p, tol: t, kmMin: String(Math.max(0, r1(p.distC - t))), kmMax: String(r1(p.distC + t)), limit: PAGE } : { ...p, tol: t }))
  const set = (o) => setS((p) => ({ ...p, ...o, limit: PAGE }))
  const tog = (key, val) => setS((p) => { const a = p[key].slice(); const i = a.indexOf(val); if (i >= 0) a.splice(i, 1); else a.push(val); return { ...p, [key]: a, limit: PAGE } })

  // ---- účet ----
  const [user, setUser] = useState(null)
  const [saved, setSavedState] = useState([])
  const [myRes, setMyRes] = useState({})
  const [myDist, setMyDist] = useState({})
  const putDist = (id, km) => { const all = { ...myDist }; if (km) all[id] = km; else delete all[id]; setMyDist(all); if (user) setSavedDist(user, id, km || null, all) }
  async function putResult(raceId, v) {
    const all = { ...myRes }; if (v) all[raceId] = v; else delete all[raceId]
    setMyRes(all)
    return saveResult(user, v, raceId, all)
  }
  const [auth, setAuth] = useState({ open: RECOVERY, mode: RECOVERY ? 'newpass' : 'login', name: '', email: '', pass: '', error: '', info: '', busy: false, pending: null })

  async function afterLogin(u) {
    setUser(u)
    loadResults(u).then(setMyRes)
    let list = await loadSaved(u)
    loadSavedDist(u).then(setMyDist)
    const p = takePendingSave() || auth.pending
    if (p && !list.includes(p)) { list = [...list, p]; await setSaved(u, p, true, list) }
    setSavedState(list)
    setAuth((a) => (a.mode === 'newpass' ? a : { ...a, open: false, pass: '', error: '', info: '', busy: false, pending: null }))
  }
  useEffect(() => {
    currentUser().then((u) => { if (u) afterLogin(u) })
    return onAuthChange((u, ev) => {
      if (ev === 'PASSWORD_RECOVERY') { if (u) { setUser(u); loadSaved(u).then(setSavedState); loadResults(u).then(setMyRes) } setAuth((a) => ({ ...a, open: true, mode: 'newpass', pass: '', error: '', info: '' })); return }
      if (u) afterLogin(u); else { setUser(null); setSavedState([]); setMyRes({}); dropFy() }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openAuth = (mode, pending = null) => setAuth((a) => ({ ...a, open: true, mode, error: '', info: '', pending }))
  const closeAuth = () => { setPendingSave(null); setAuth((a) => ({ ...a, open: false, pending: null, error: '', info: '' })) }

  async function doProvider(p) {
    setPendingSave(auth.pending)
    setAuth((a) => ({ ...a, busy: true, error: '' }))
    const r = await signInProvider(p)
    if (r.user) return afterLogin(r.user)
    if (r.error) setAuth((a) => ({ ...a, busy: false, error: r.error }))
  }
  async function doEmail() {
    const email = auth.email.trim()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setAuth((a) => ({ ...a, error: tr('Zadej platný e-mail.') }))
    if (auth.pass.length < 8) return setAuth((a) => ({ ...a, error: tr('Heslo musí mít alespoň 8 znaků.') }))
    setAuth((a) => ({ ...a, busy: true, error: '', info: '' }))
    setPendingSave(auth.pending)
    const r = auth.mode === 'register' ? await signUpEmail(auth.name.trim(), email, auth.pass) : await signInEmail(email, auth.pass)
    if (r.user) return afterLogin(r.user)
    setAuth((a) => ({ ...a, busy: false, error: r.error || '', info: r.info || '' }))
  }
  async function doNewPass() {
    if (auth.pass.length < 8) return setAuth((a) => ({ ...a, error: tr('Heslo musí mít alespoň 8 znaků.') }))
    setAuth((a) => ({ ...a, busy: true, error: '' }))
    const e = await updatePassword(auth.pass)
    if (e) return setAuth((a) => ({ ...a, busy: false, error: e }))
    try { history.replaceState(null, '', location.pathname) } catch { /* ignore */ }
    setAuth((a) => ({ ...a, open: false, mode: 'login', pass: '', busy: false }))
    toast(tr('Nové heslo je uložené. Příště se s ním přihlásíš.'))
  }
  async function doReset() {
    const email = auth.email.trim()
    if (!email) return setAuth((a) => ({ ...a, error: tr('Nejdřív vyplň e-mail.') }))
    const msg = await resetPassword(email)
    setAuth((a) => ({ ...a, info: msg, error: '' }))
  }
  function onDeleted() { import('./components/Notify').then((m) => m.dropPush()).catch(() => {}); setUser(null); setSavedState([]); dropFy(); setS((p) => ({ ...p, view: 'seznam' })); toast(tr('Účet je smazaný. Díky, že jsi s námi běhal(a).')) }
  async function doLogout() { await import('./components/Notify').then((m) => m.dropPush()).catch(() => {}); await signOut(); setUser(null); setSavedState([]); dropFy(); if (s.view === 'muj') setS((p) => ({ ...p, view: 'seznam' })) }

  async function toggleSave(id) {
    if (!user) return openAuth('register', id)
    const on = !saved.includes(id)
    const list = on ? [...saved, id] : saved.filter((x) => x !== id)
    setSavedState(list)
    await setSaved(user, id, on, list)
  }
  const showMuj = () => { if (!user) return openAuth('login'); setS((p) => ({ ...p, view: 'muj' })) }

  // ---- filtrování ----
  function match(r, skip) {
    if (r.user && r.reported >= 3) return false
    if (s.view === 'vysledky') { if (!isPast(r) || r.from < RES_FROM) return false } else if (isPast(r)) return false
    if (s.kmMin !== '' || s.kmMax !== '') { const lo = s.kmMin === '' ? 0 : parseFloat(s.kmMin), hi = s.kmMax === '' ? 9999 : parseFloat(s.kmMax); if (!r.tracks.some((t) => t[0] >= lo && t[0] <= hi)) return false }
    if (s.radius && kmOf(r) > s.radius) return false
    if (s.q) { const q = s.q.toLowerCase(); if ((r.name + ' ' + r.place + ' ' + r.region).toLowerCase().indexOf(q) < 0) return false }
    if (s.dist.length && !r.tracks.some((t) => DISTS.some((d) => s.dist.includes(d.id) && t[0] >= d.lo && t[0] <= d.hi))) return false
    if (skip !== 'surf' && s.surf.length && !s.surf.includes(r.surface)) return false
    if (s.terrain !== 'vse' && terrainOf(r) !== s.terrain) return false
    if (skip !== 'region' && s.regions.length && !s.regions.includes(r.region)) return false
    if (s.flags.length && !s.flags.every((f) => hasFlag(r, f))) return false
    if (skip !== 'series' && s.series.length && !s.series.includes(r.series)) return false
    if (skip !== 'plat' && s.plats.length && !s.plats.some((p) => r.plat.includes(p))) return false
    if (skip !== 'status' && s.status.length && !s.status.includes(r.status)) return false
    if (skip !== 'reg' && s.regOnly && !hasReg(r)) return false
    if (skip !== 'month' && s.month && r.from.slice(0, 7) !== s.month) return false
    if (s.types.length && !QTYPES.some((t) => s.types.includes(t.id) && t.test(r))) return false
    if (s.who.length && !QWHO.every((t) => !s.who.includes(t.id) || t.test(r))) return false
    if (skip !== 'month' && s.dateFrom && (r.to || r.from) < s.dateFrom) return false
    if (skip !== 'month' && s.dateTo && r.from > s.dateTo) return false
    return true
  }
  const isMuj = s.view === 'muj' && !!user
  const isRes = s.view === 'vysledky' && !isMuj

  const res = useMemo(() => {
    const list = isMuj ? RACES.filter((r) => saved.includes(r.id)) : RACES.filter((r) => match(r, ''))
    const minKm = (r) => (r.tracks.length ? Math.min(...r.tracks.map((t) => t[0])) : 9999)
    if (s.sort === 'blizko' && !isMuj) list.sort((a, b) => kmOf(a) - kmOf(b))
    else if (s.sort === 'kratke' && !isMuj) list.sort((a, b) => minKm(a) - minKm(b))
    else if (isRes) list.sort((a, b) => (a.from < b.from ? 1 : a.from > b.from ? -1 : a.name.localeCompare(b.name, 'cs')))
    else list.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : (a.start || '99') < (b.start || '99') ? -1 : 1))
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, saved, isMuj, home, ver])

  const counted = (list, key, skip, test) => {
    const base = RACES.filter((r) => match(r, skip))
    return list.map((x) => { const id = x.id || x; const on = s[key].includes(id); const c = base.filter((r) => test(r, id)).length; return { id, label: x.label || x, count: c, on, cls: on ? 'chip on' : c === 0 ? 'chip zero' : 'chip', pick: () => tog(key, id) } })
  }
  const simple = (list, key, getId, getLabel) => list.map((x) => { const id = getId(x); const on = s[key].includes(id); return { id, label: getLabel(x), on, cls: on ? 'chip on' : 'chip', pick: () => tog(key, id) } })

  // měsíce
  const months = (() => {
    const base = RACES.filter((r) => match(r, 'month'))
    const mc = []; let y = +TODAY.slice(0, 4), m = +TODAY.slice(5, 7) - 1 // od aktuálního měsíce
    if (isRes) { y = +RES_FROM.slice(0, 4); m = +RES_FROM.slice(5, 7) - 1 }
    const nM = isRes ? (+TODAY.slice(0, 4) - y) * 12 + (+TODAY.slice(5, 7) - 1 - m) + 1 : 12
    for (let i = 0; i < nM; i++) { const key = y + '-' + (m + 1 < 10 ? '0' : '') + (m + 1); mc.push({ key, mm: m, yy: y, cnt: base.filter((r) => r.from.slice(0, 7) === key).length }); m++; if (m > 11) { m = 0; y++ } }
    const mx = Math.max(1, ...mc.map((x) => x.cnt))
    return mc.map((x) => ({ ...x, h: 4 + Math.round((x.cnt / mx) * 74), on: s.month === x.key }))
  })()

  // aktivní filtry
  const active = []
  const add = (label, fn) => active.push({ label, fn })
  if (s.regOnly) add(tr('jen s online přihláškou'), () => set({ regOnly: false }))
  if (s.radius) add('do ' + s.radius + ' km', () => set({ radius: 0 }))
  if (s.q) add('„' + s.q + '“', () => set({ q: '' }))
  if (s.kmMin !== '' || s.kmMax !== '') add(s.kmMax === '' ? s.kmMin + '+ km' : s.kmMin === '' ? 'do ' + s.kmMax + ' km' : s.kmMin + '–' + s.kmMax + ' km', () => set({ kmMin: '', kmMax: '' }))
  s.dist.forEach((id) => add(DISTS.find((x) => x.id === id).label, () => tog('dist', id)))
  s.surf.forEach((v) => add(SURFLAB[v], () => tog('surf', v)))
  if (s.terrain !== 'vse') add(TERRLAB[s.terrain], () => set({ terrain: 'vse' }))
  s.regions.forEach((v) => add(regionLabel(v), () => tog('regions', v)))
  s.flags.forEach((v) => add(FLAGS.find((x) => x.id === v).label, () => tog('flags', v)))
  s.series.forEach((v) => add(v, () => tog('series', v)))
  s.plats.forEach((v) => add(PLATS.find((x) => x.id === v).label, () => tog('plats', v)))
  s.status.forEach((v) => add(STATUS.find((x) => x.id === v).label, () => tog('status', v)))
  s.types.forEach((v) => add(QTYPES.find((x) => x.id === v).label, () => tog('types', v)))
  s.who.forEach((v) => add(QWHO.find((x) => x.id === v).label, () => tog('who', v)))
  if (s.dateFrom || s.dateTo) add((s.dateFrom ? s.dateFrom.split('-').reverse().join('. ') : '…') + ' – ' + (s.dateTo ? s.dateTo.split('-').reverse().join('. ') : '…'), () => set({ dateFrom: '', dateTo: '' }))
  if (s.month) add(MON[parseInt(s.month.slice(5, 7), 10) - 1] + ' ' + s.month.slice(0, 4), () => set({ month: '' }))

  const advCount = (s.terrain !== 'vse' ? 1 : 0) + s.series.length + s.regions.length + s.plats.length
  const kmSummary = s.kmMin !== '' || s.kmMax !== '' ? tr('Hledám tratě ') + (s.kmMax === '' ? 'od ' + fmtKm(s.kmMin) + ' km' : s.kmMin === '' ? 'do ' + fmtKm(s.kmMax) + ' km' : fmtKm(s.kmMin) + '–' + fmtKm(s.kmMax) + ' km') + tr('. Stačí, když se do rozmezí vejde jedna z tratí závodu.') : tr('Vyber délku a rozptyl, nebo zadej vlastní rozmezí.')
  const n = res.length
  const countLabel = isRes ? n + (n === 1 ? tr(' doběhnutý závod') : n >= 2 && n <= 4 ? tr(' doběhnuté závody') : tr(' doběhnutých závodů')) : n + (n === 1 ? tr(' závod') : n >= 2 && n <= 4 ? tr(' závody') : tr(' závodů'))
  const cntP = (p) => RACES.filter((r) => r.plat.includes(p)).length
  const nReg = RACES.filter(hasReg).length
  const regOnlyCount = RACES.filter((r) => match(r, 'reg')).filter(hasReg).length
  const shown = isMuj ? res : res.slice(0, s.limit)
  const hx = ((home.lon - 12.09) / (18.86 - 12.09) * 100).toFixed(1), hy = ((51.06 - home.lat) / (51.06 - 48.55) * 100).toFixed(1)
  const forYouLive = useMemo(() => (user && saved.length ? recommend(RACES, saved, home, TODAY) : []), [user, saved, home, ver])
  // poslední doporučení si pamatujeme, aby se sekce při načtení účtu nevkládala dodatečně (posun stránky)
  const [fyCache, setFyCache] = useState(() => { try { return JSON.parse(localStorage.getItem('rundar.fy') || '[]') } catch { return [] } })
  useEffect(() => { if (forYouLive.length) { const ids = forYouLive.map((r) => r.id); setFyCache(ids); try { localStorage.setItem('rundar.fy', JSON.stringify(ids)) } catch { /* ignore */ } } }, [forYouLive])
  const forYou = useMemo(() => (forYouLive.length || !fyCache.length ? forYouLive : fyCache.map((id) => RACES.find((r) => r.id === id)).filter((r) => r && (r.to || r.from) >= TODAY)), [forYouLive, fyCache, ver])
  const dropFy = () => { setFyCache([]); try { localStorage.removeItem('rundar.fy') } catch { /* ignore */ } }
  FORYOU.clear(); forYou.forEach((r) => FORYOU.add(r.id))
  const initials = user ? user.name.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') : ''

  let mujSummary = ''
  if (isMuj) {
    if (!n) mujSummary = tr('Zatím žádné uložené závody')
    else {
      const today = new Date(); today.setHours(0, 0, 0, 0)
      const next = res.find((r) => new Date(r.from + 'T00:00:00') >= today)
      mujSummary = n + (n === 1 ? tr(' uložený závod') : n <= 4 ? tr(' uložené závody') : tr(' uložených závodů'))
      const done = res.filter(isPast).length, withRes = Object.keys(myRes).filter((id) => saved.includes(id))
      const kmSum = withRes.reduce((a, id) => a + (myRes[id].distance || 0), 0)
      if (done) mujSummary += ' · ' + done + tr(' doběhnuto') + (withRes.length ? ' · ' + withRes.length + (withRes.length === 1 ? tr(' zapsaný výsledek') : withRes.length <= 4 ? tr(' zapsané výsledky') : tr(' zapsaných výsledků')) + (kmSum ? ', ' + fmtKm(Math.round(kmSum * 10) / 10) + tr(' km v závodech') : '') : '')
      if (next) { const dd = Math.round((new Date(next.from + 'T00:00:00') - today) / 86400000); mujSummary += tr(' · nejbližší ') + (dd === 0 ? 'dnes' : dd === 1 ? tr('zítra') : 'za ' + dd + (dd < 5 ? ' dny' : tr(' dní'))) + ': ' + next.name }
    }
  }

  const isReg = auth.mode === 'register'
  const segBtn = (on) => ({ minHeight: 32, padding: '0 10px', border: 0, font: '600 13px Inter,InterFB,sans-serif', cursor: 'pointer', background: on ? '#FFFFFF' : 'transparent', color: on ? '#15171A' : '#B8BCC2' })
  const reset = () => setS({ ...INITIAL, view: s.view, sort: s.sort })

  const filterPanel = (
          <section aria-label={tr('Filtry')} className="qpanel">
            {(<>
            <div className="qrow">
              <p className="qlab">{tr('Kdy:')}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                <label className="qdate"><span className="sr">{tr('Od data')}</span><input type="date" value={s.dateFrom} onChange={(e) => set({ dateFrom: e.target.value, month: '' })} /></label>
                <label className="qdate"><span className="sr">{tr('Do data')}</span><input type="date" value={s.dateTo} onChange={(e) => set({ dateTo: e.target.value, month: '' })} /></label>
                <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginLeft: 6 }}>
                  {(isRes ? QWHEN_RES : QWHEN).map((w) => { const r = w.range(); const on = s.dateFrom === r[0] && s.dateTo === r[1]; return <button key={w.id} className={on ? 'qlink on' : 'qlink'} aria-pressed={on} onClick={() => set(on ? { dateFrom: '', dateTo: '' } : { dateFrom: r[0], dateTo: r[1], month: '' })}>{w.label}</button> })}
                </span>
              </div>
              <div className="wrapchips" style={{ marginTop: 12 }}>
                {months.map((m) => <button key={m.key} className={m.on ? 'qchip on' : m.cnt ? 'qchip' : 'qchip zero'} aria-pressed={m.on} onClick={() => set({ month: m.on ? '' : m.key, dateFrom: '', dateTo: '' })} style={{ minHeight: 42 }}>{MONFULL[m.mm]}{m.mm === 0 && !isRes ? ' ' + m.yy : ''}<span className="cnt">{m.cnt}</span></button>)}
              </div>
            </div>

            </>)}
            <div className="qrow qsplit">
              <div>
                <label htmlFor="loc" className="qlab" style={{ display: 'block' }}>{tr('Kde:')}</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <input id="loc" type="text" value={loc} onChange={(e) => typeLoc(e.target.value)} placeholder={tr('tvoje město, např. Liberec')} style={{ flex: '1 1 180px', minHeight: 48 }} list="mista" />
                  <button type="button" className="geobtn" onClick={useMyLocation}><Icon size={16} d={<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7" /></>} />{tr('Moje poloha')}</button>
                  <datalist id="mista">{PLACE_NAMES.map((p) => <option key={p} value={p} />)}</datalist>
                  <div className="wrapchips">
                    {RADII.map((r) => <button key={r.id} className={s.radius === r.id ? 'qchip on' : 'qchip'} aria-pressed={s.radius === r.id} onClick={() => set({ radius: r.id })} style={{ minHeight: 48 }}>{r.id ? 'do ' + r.label : r.label}</button>)}
                  </div>
                </div>
                <p className="qhint">{geoMsg || (home.found ? tr('Vzdálenosti počítám od: ') + home.name + (hasPref ? tr(' · pamatuji si to v tomto prohlížeči') : '') : tr('Místo „') + loc + tr('“ zatím neznám, počítám od Prahy. Zkus větší město.'))}</p>
              </div>
              <div>
                <label htmlFor="q" className="qlab" style={{ display: 'block' }}>{tr('Hledat:')}</label>
                <input id="q" type="text" value={s.q} onChange={(e) => set({ q: e.target.value })} placeholder={tr('název závodu, např. Ještěd')} style={{ width: '100%', minHeight: 48 }} />
              </div>
            </div>

            <div className="qrow">
              <p className="qlab">{tr('Typ závodu:')}</p>
              <div className="wrapchips">
                {QTYPES.map((t) => { const on = s.types.includes(t.id); return <button key={t.id} className={on ? 'qchip on' : 'qchip'} aria-pressed={on} onClick={() => tog('types', t.id)}><QIcon id={t.id} />{t.label}</button> })}
              </div>
            </div>

            <div className="qrow" style={{ borderBottom: 0 }}>
              <p className="qlab">{tr('Vzdálenost:')}</p>
              <div className="wrapchips">
                {DCENT.map((d) => { const on = s.distC === d.v; return <button key={d.l} className={on ? 'qchip on' : 'qchip'} aria-pressed={on} onClick={() => pickCenter(d.v)}>{d.l}</button> })}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 24px', alignItems: 'center', marginTop: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, color: '#4A4F56', fontWeight: 600 }}>{tr('Rozptyl')}</span>
                  <span className="tolseg">
                    {TOLS.map((t) => <button key={t.v} className={s.tol === t.v ? 'on' : ''} aria-pressed={s.tol === t.v} onClick={() => setTol(t.v)}>{t.l}</button>)}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, color: '#4A4F56', fontWeight: 600 }}>{tr('nebo vlastní rozmezí')}</span>
                  <label htmlFor="kmmin" className="sr">{tr('Od kilometrů')}</label>
                  <input id="kmmin" className="kmin" type="number" min="0" placeholder={tr('od')} value={s.kmMin} onChange={(e) => set({ kmMin: e.target.value, distC: '' })} />
                  <span aria-hidden="true">–</span>
                  <label htmlFor="kmmax" className="sr">{tr('Do kilometrů')}</label>
                  <input id="kmmax" className="kmin" type="number" min="0" placeholder={tr('do')} value={s.kmMax} onChange={(e) => set({ kmMax: e.target.value, distC: '' })} />
                  <span style={{ fontSize: 14, color: '#5A5F66' }}>{tr('km')}</span>
                </div>
              </div>
              <p className="qhint">{kmSummary}</p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 4 }}>
              <button className={adv ? 'advbtn on' : 'advbtn'} aria-expanded={adv} onClick={() => setAdv(!adv)}>
                <Icon size={18} d={<><path d="M4 6h16M7 12h10M10 18h4" /></>} />
                Kompletní filtrace{advCount ? ' (' + advCount + ')' : ''}
                <span aria-hidden="true" style={{ transform: adv ? 'rotate(180deg)' : 'none', display: 'inline-block' }}>▾</span>
              </button>
            </div>

            {adv && (
              <div className="advpanel">
                <div className="advgrid">
                  <div>
                    <p className="flab">{tr('Profil trati')}</p>
                    <div className="wrapchips">{TERR.map((t) => <button key={t.id} className={s.terrain === t.id ? 'chip on' : 'chip'} aria-pressed={s.terrain === t.id} onClick={() => set({ terrain: t.id })}>{t.label}</button>)}</div>
                    <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#5A5F66', lineHeight: 1.5 }}>{tr('Podle převýšení na km. Zatím známe jen u části závodů.')}</p>
                  </div>
                  <div>
                    <p className="flab">{tr('Seriál')}</p>
                    <div className="wrapchips">{counted(SERIES, 'series', 'series', (r, id) => r.series === id).map((c) => <button key={c.id} className={c.cls} aria-pressed={c.on} onClick={c.pick}>{c.label}<span className="cnt">{c.count}</span></button>)}</div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <p className="flab">{tr('Kraj')}</p>
                    <div className="wrapchips">{counted(KRAJE, 'regions', 'region', (r, id) => r.region === id).map((c) => <button key={c.id} className={c.cls} aria-pressed={c.on} onClick={c.pick}>{c.label}<span className="cnt">{c.count}</span></button>)}</div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <p className="flab">{tr('Zdroj dat')}</p>
                    <div className="wrapchips">{counted(PLATS, 'plats', 'plat', (r, id) => r.plat.includes(id)).map((c) => <button key={c.id} className={c.cls} aria-pressed={c.on} onClick={c.pick}>{c.label}<span className="cnt">{c.count}</span></button>)}</div>
                  </div>
                </div>
              </div>
            )}
          </section>
  )

  const wk = weekend(0)
  const onWk = s.dateFrom === wk[0] && s.dateTo === wk[1]
  const lwk = weekend(-1)
  const onLwk = s.dateFrom === lwk[0] && s.dateTo === lwk[1]
  const QUICK = [
    { l: tr('Minulý víkend'), res: true, on: onLwk, f: () => set(onLwk ? { dateFrom: '', dateTo: '' } : { dateFrom: lwk[0], dateTo: lwk[1], month: '' }) },
    { l: tr('Tento víkend'), on: onWk, f: () => set(onWk ? { dateFrom: '', dateTo: '' } : { dateFrom: wk[0], dateTo: wk[1], month: '' }) },
    { l: tr('Do 50 km'), on: s.radius === 50, f: () => set({ radius: s.radius === 50 ? 0 : 50 }) },
    { l: tr('5 km'), on: s.distC === 5, f: () => pickCenter(5) },
    { l: tr('10 km'), on: s.distC === 10, f: () => pickCenter(10) },
    { l: tr('Půlmaraton'), on: s.distC === 21.1, f: () => pickCenter(21.1) },
    { l: tr('Trail'), on: s.types.includes('trail'), f: () => tog('types', 'trail') },
    { l: tr('Silnice'), on: s.types.includes('silnice'), f: () => tog('types', 'silnice') },
    { l: tr('S online přihláškou'), on: s.regOnly, f: () => set({ regOnly: !s.regOnly }) },
  ]
  const fCount = active.filter((a) => !a.label.startsWith('„')).length
  const openLoc = () => { setSheet(true); setTimeout(() => { const el = document.getElementById('loc'); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); el.select() } }, 80) }
  const goView = (v) => { if (routed) go('/'); if (v === 'muj') return showMuj(); setS((p) => ({ ...p, view: v, ...(((v === 'vysledky') !== (p.view === 'vysledky')) ? { month: '', dateFrom: '', dateTo: '', limit: PAGE } : {}) })); window.scrollTo(0, 0) }

  return (
    <div className={mob ? 'mroot' : ''} style={{ fontFamily: 'Inter,InterFB,sans-serif', color: '#15171A', background: '#F5F4EF', minHeight: '100vh' }}>
      {DEMO && (
        <div role="status" style={{ background: '#FCE9DD', color: '#7C2D12', fontSize: 13, padding: '8px 16px', textAlign: 'center' }}>
          {mob ? tr('Testovací verze – účty jen v tomto prohlížeči') : tr('Testovací verze · účty a uložené závody se zatím ukládají jen v tomto prohlížeči')}
        </div>
      )}
      {mob ? (<>
      <header className="mhead">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: '#C2410C', display: 'grid', placeItems: 'center', color: '#fff' }}>
            <Icon size={17} w={2.2} d={<><path d="M21 12a9 9 0 1 1-9-9" /><path d="M16.5 12a4.5 4.5 0 1 1-4.5-4.5" /><path d="M12 12l6.4-6.4" /><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="18.6" cy="5.4" r="1.6" fill="currentColor" stroke="none" /></>} />
          </div>
          <span style={{ fontFamily: "'Space Grotesk',SGFB,sans-serif", fontWeight: 700, fontSize: 19 }}>Rundar</span>
        </div>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><button className="hbtn" onClick={() => switchLang(getLang() === 'cs' ? 'en' : 'cs')} style={{ minHeight: 36, padding: '0 8px', fontSize: 12 }} aria-label="Language">{getLang() === 'cs' ? 'EN' : 'CZ'}</button><button className="hbtn" onClick={() => setAddOpen(true)} style={{ minHeight: 36, padding: '0 10px', borderColor: '#C2410C', color: '#FDBA8C' }} aria-label={tr('Přidat závod')}>+ {getLang() === 'en' ? 'Race' : 'Závod'}</button>
        {!user ? <button className="hbtn" onClick={() => openAuth('login')} style={{ minHeight: 36 }}>{tr('Přihlásit')}</button>
          : <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="avatar notranslate" translate="no" aria-hidden="true" style={{ width: 30, height: 30, fontSize: 12 }}>{initials}</span><button className="hbtn" onClick={doLogout} style={{ minHeight: 34, fontSize: 13, padding: '0 10px' }}>{tr('Odhlásit')}</button></span>}</span>
      </header>
      </>) : (<>
      <header style={{ background: '#15171A', color: '#FFFFFF' }}>
        <div style={{ maxWidth: 1360, margin: '0 auto', padding: '18px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: '#C2410C', display: 'grid', placeItems: 'center', color: '#fff' }}>
              <Icon size={20} w={2.2} d={<><path d="M21 12a9 9 0 1 1-9-9" /><path d="M16.5 12a4.5 4.5 0 1 1-4.5-4.5" /><path d="M12 12l6.4-6.4" /><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="18.6" cy="5.4" r="1.6" fill="currentColor" stroke="none" /></>} />
            </div>
            <span style={{ fontFamily: "'Space Grotesk',SGFB,sans-serif", fontWeight: 700, fontSize: 22 }}>Rundar</span>
            <span style={{ fontSize: 13, color: '#B8BCC2' }}>{tr('kalendář běžeckých závodů')}</span>
          </div>
          <nav aria-label={tr('Hlavní')} style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 14, flexWrap: 'wrap' }}>
            <a href="/" onClick={(e) => { e.preventDefault(); goView('seznam') }} style={{ color: !routed && !isRes && !isMuj ? '#FFFFFF' : '#B8BCC2', textDecoration: 'none', fontWeight: !routed && !isRes && !isMuj ? 700 : 500 }}>{tr('Kalendář')}</a>
            <a href="/zavody/" onClick={(e) => { e.preventDefault(); go('/zavody/') }} style={{ color: landM ? '#FFFFFF' : '#B8BCC2', textDecoration: 'none', fontWeight: landM ? 700 : 500 }}>{tr('Kraje a města')}</a>
            <a href="/" onClick={(e) => { e.preventDefault(); goView('vysledky') }} style={{ color: !routed && isRes ? '#FFFFFF' : '#B8BCC2', textDecoration: 'none', fontWeight: !routed && isRes ? 700 : 500 }}>{tr('Výsledky')}</a>
            <a href="/trenink/" onClick={(e) => { e.preventDefault(); go('/trenink/') }} style={{ color: pageKind === 'trenink' ? '#FFFFFF' : '#B8BCC2', textDecoration: 'none', fontWeight: pageKind === 'trenink' ? 700 : 500 }}>{tr('Trénink')}</a>
            <a href="/blog/" onClick={(e) => { e.preventDefault(); go('/blog/') }} style={{ color: pageKind === 'blog' || blogSlug ? '#FFFFFF' : '#B8BCC2', textDecoration: 'none', fontWeight: pageKind === 'blog' || blogSlug ? 700 : 500 }}>{tr('Blog')}</a>
            <span style={{ display: 'inline-flex', border: '1px solid #3A3E45', borderRadius: 8, overflow: 'hidden' }}>
              <button aria-pressed={getLang() === 'cs'} style={segBtn(getLang() === 'cs')} onClick={() => switchLang('cs')}>CZ</button>
              <button aria-pressed={getLang() === 'en'} style={segBtn(getLang() === 'en')} onClick={() => switchLang('en')} title="English">EN</button>
            </span>
            <button className="hbtn" onClick={() => setAddOpen(true)} style={{ borderColor: '#C2410C', color: '#FDBA8C' }}>+ {tr('Přidat závod')}</button>
            {!user ? (
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button className="hbtn" onClick={() => openAuth('login')}>{tr('Přihlásit')}</button>
                <button className="btn" onClick={() => openAuth('register')} style={{ minHeight: 38 }}>{tr('Registrace')}</button>
              </span>
            ) : (
              <span style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <button className="hbtn" onClick={showMuj}>{tr('Můj profil')} ({saved.length})</button>
                <span className="avatar notranslate" translate="no" aria-hidden="true">{initials}</span>
                <span className="uemail" style={{ fontSize: 13, color: '#C9CCD1', maxWidth: 170, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</span>
                <button className="hbtn" onClick={doLogout} style={{ minHeight: 34, fontSize: 13 }}>{tr('Odhlásit')}</button>
              </span>
            )}
          </nav>
        </div>
      </header>

      <section style={{ background: '#15171A', color: '#FFFFFF', padding: '8px 0 30px' }}>
        <div style={{ maxWidth: 1360, margin: '0 auto', padding: '0 24px' }}>
          <h1 style={{ fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 'clamp(30px, 4.4vw, 50px)', lineHeight: 1.05, margin: '10px 0 8px', letterSpacing: '-0.02em' }}>{tr(QUOTE[0])}</h1>
          <p style={{ margin: 0, color: '#C9CCD1', fontSize: 17, maxWidth: '62ch' }}>{tr(QUOTE[1])}</p>
        </div>
      </section>
      </>)}

      <div style={{ maxWidth: 1360, margin: '0 auto', padding: '26px 24px 64px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {!isMuj && !mob && !routed && filterPanel}

        <main style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: mob ? 12 : 18 }}>
          {routed ? (<Suspense fallback={<div style={{ minHeight: '60vh' }} />}>{blogSlug ? <BlogPost slug={blogSlug} go={go} /> : pageKind === 'blog' ? <BlogList go={go} /> : pageKind === 'trenink' ? <Training user={user} openAuth={openAuth} races={RACES} myRes={myRes} saved={saved} go={go} myDist={myDist} onDist={putDist} />
            : landM ? <Landing slug={landM[1]} races={RACES} today={TODAY} go={go} />
            : pageKind === 'navody' ? <Guides go={go} onResults={() => goView('vysledky')} />
            : pageKind ? <StaticPage kind={pageKind} go={go} onContact={() => setReport('msg')} />
            : routeRace ? <RaceDetail r={routeRace} go={go} nearby={nearbyOf(routeRace)}><RaceCard key={routeRace.id} r={routeRace} km={kmOf(routeRace)} loc={home.name} saved={!!user && saved.includes(routeRace.id)} onSave={() => toggleSave(routeRace.id)} mob={mob} initOpen {...cardProps(routeRace)} />{!isPast(routeRace) && <p style={{ margin: 0, fontSize: 14, color: '#5A5F66' }}>{tr('Další závody: ')}{[[regionPath(routeRace.region), regionLabel(routeRace.region)], [monthPath(routeRace.from), monthName(routeRace.from, getLang() === 'en')]].map(([p, l], i) => <span key={p}>{i ? ' · ' : ''}<a href={p} onClick={(e) => { e.preventDefault(); go(p) }} style={{ color: '#C2410C' }}>{l}</a></span>)}</p>}</RaceDetail>
            : <div style={{ background: '#FFFFFF', border: '1px dashed #B9B5A8', borderRadius: 14, padding: 36, textAlign: 'center' }}><p style={{ margin: '0 0 14px', fontSize: 17 }}>{ver ? tr('Tenhle závod jsme nenašli – možná byl smazán.') : tr('Načítám…')}</p><button className="btn" onClick={() => go('/')}>{tr('Zpět na závody')}</button></div>
          }</Suspense>) : (<>
          {mob && !isMuj && (
            <div className="mtop">
              <div className="msbar">
                <label htmlFor="mq" className="sr">{tr('Hledat závod nebo místo')}</label>
                <input id="mq" type="search" value={s.q} onChange={(e) => set({ q: e.target.value })} placeholder={tr('Hledat závod nebo místo')} />
                <button className={fCount ? 'mfilt on' : 'mfilt'} onClick={() => setSheet(true)} aria-label={'Filtry' + (fCount ? tr(', aktivních ') + fCount : '')}>
                  <Icon size={18} d={<path d="M4 6h16M7 12h10M10 18h4" />} />{tr('Filtry')}{fCount ? <span className="fbadge">{fCount}</span> : null}
                </button>
              </div>
              <div className="mquick" role="group" aria-label={tr('Rychlý výběr')}>
                {!isRes && <a className="qc" href="/zavody/" onClick={(e) => { e.preventDefault(); go('/zavody/') }} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none', borderColor: '#C2410C', color: '#C2410C' }}>📍 {tr('Kraje a města')}</a>}
                {QUICK.filter((q) => (isRes ? !(q.l === tr('Tento víkend')) : !q.res)).map((q) => <button key={q.l} className={q.on ? 'qc on' : 'qc'} aria-pressed={q.on} onClick={q.f}>{q.l}</button>)}
              </div>
            </div>
          )}

          {!isMuj && !hasPref && (
            <div className="locbox">
              <p><b>{tr('Odkud vyrážíš?')}</b> {tr('Zvol si svoje místo a uvidíš, jak to máš na závody daleko. Zatím počítám od Prahy.')}</p>
              <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="geobtn" onClick={useMyLocation}>{tr('📍 Použít moji polohu')}</button>
                <button className="ghost" style={{ minHeight: 44 }} onClick={() => { if (mob) openLoc(); else { const el = document.getElementById('loc'); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); el.select() } } }}>{tr('Zadat město')}</button>
                <button className="linkbtn" style={{ color: '#5A5F66', fontWeight: 500 }} onClick={() => setHasPref(true)}>{tr('Praha mi vyhovuje')}</button>
              </span>
              {geoMsg && <p style={{ flexBasis: '100%', color: '#7C2D12' }}>{geoMsg}</p>}
            </div>
          )}

          {user && (s.view === 'seznam' || isMuj) && <ResultAsk user={user} races={RACES} saved={saved} myRes={myRes} myDist={myDist} today={TODAY} onSave={putResult} />}
          {s.view === 'seznam' && !isMuj && <Featured own0={hasPref} races={RACES} today={TODAY} kmOf={kmOf} go={go} mob={mob} />}
          {s.view === 'seznam' && !isMuj && <ForYou list={forYou.slice(0, 3)} kmOf={kmOf} go={go} onSave={toggleSave} mob={mob} />}

          {mob ? (
            <div className="mtool">
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
                <span style={{ fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 21, fontWeight: 700, whiteSpace: 'nowrap' }}>{countLabel}</span>
                {!isMuj && <button className="mloc" onClick={openLoc}>od: {home.short || home.name}</button>}
              </div>
              {!isMuj && <select aria-label={tr('Řadit')} value={s.sort} onChange={(e) => setS((p) => ({ ...p, sort: e.target.value }))} style={{ minHeight: 38, fontSize: 14, padding: '0 8px' }}>
                <option value="datum">{tr('Podle data')}</option><option value="blizko">{tr('Nejblíž')}</option><option value="kratke">{tr('Nejkratší')}</option>
              </select>}
            </div>
          ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 26, fontWeight: 700 }}>{countLabel}</span>
              {!isMuj && <span style={{ fontSize: mob ? 13 : 14, color: '#5A5F66' }}>{isRes ? tr('za posledních 5 týdnů · výsledky z archivu ČAS a časomír') : mob ? tr('od: ') + home.name : ((s.radius ? 'do ' + s.radius + ' km od: ' + home.name : tr('v celé ČR · vzdálenosti od: ') + home.name) + ' · ' + nReg + tr(' s online přihláškou'))}</span>}
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              {!isMuj && <>
                <label htmlFor="sort" className={mob ? 'sr' : ''} style={{ fontSize: 13, color: '#5A5F66' }}>{tr('Řadit')}</label>
                <select id="sort" value={s.sort} onChange={(e) => setS((p) => ({ ...p, sort: e.target.value }))} style={{ minHeight: mob ? 38 : 40, fontSize: mob ? 14 : 15 }}>
                  <option value="datum">{tr('Podle data')}</option><option value="blizko">{tr('Nejblíž ode mě')}</option><option value="kratke">{tr('Nejkratší trať')}</option>
                </select>
              </>}
              {!mob && <span style={{ display: 'inline-flex', background: '#ECEAE3', borderRadius: 10, padding: 3 }}>
                <button className={s.view === 'seznam' ? 'seg on' : 'seg'} aria-pressed={s.view === 'seznam'} onClick={() => goView('seznam')}>{tr('Seznam')}</button>
                <button className={isRes ? 'seg on' : 'seg'} aria-pressed={isRes} onClick={() => goView('vysledky')}>{tr('Výsledky')}</button>
                <button className={s.view === 'mapa' ? 'seg on' : 'seg'} aria-pressed={s.view === 'mapa'} onClick={() => setS((p) => ({ ...p, view: 'mapa' }))}>{tr('Mapa')}</button>
                <button className={isMuj ? 'seg on' : 'seg'} aria-pressed={isMuj} onClick={showMuj}>{tr('Můj profil')}</button>
              </span>}
            </div>
          </div>

          )}

          {!isMuj && active.length > 0 && (
            <div className={mob ? 'mscroll' : ''} style={{ display: 'flex', flexWrap: mob ? 'nowrap' : 'wrap', gap: 8 }}>
              {active.map((a) => <button key={a.label} className="chip" onClick={a.fn} aria-label={'Odebrat filtr ' + a.label} style={{ background: '#FCE9DD', borderColor: '#F2C4A6', color: '#7C2D12', minHeight: 34, padding: '4px 12px' }}>{a.label}  ✕</button>)}
            </div>
          )}

          {isRes && (
            <div className="resinfo">
              <b>{tr('Výsledky závodů.')}</b> Po doběhnutí se každý závod z kalendáře přesune sem a tlačítko vede rovnou na výsledky – u časomíry nebo v archivu Českého běhu. Filtry místa, vzdálenosti a typu fungují stejně jako v kalendáři.
            </div>
          )}

          {isMuj && <Suspense fallback={<div style={{ minHeight: 320 }} />}><Profile user={user} initials={initials} savedRaces={RACES.filter((r) => saved.includes(r.id))} myRes={myRes} myDist={myDist} today={TODAY} go={go} summary={mujSummary} mine={RACES.filter((r) => r.submitter && user && r.submitter === user.id)} home={home} onDeleted={onDeleted} onEdit={(r) => setEditRow(r.row)}
            onIcs={() => downloadIcs(res, 'muj-kalendar-zavodu.ics', tr('Moje závody – Rundar'))} onBack={() => setS((p) => ({ ...p, view: 'seznam' }))} /></Suspense>}
          {isMuj && <ForYou list={forYou} kmOf={kmOf} go={go} onSave={toggleSave} mob={mob} title={tr('Doporučeno do tvého kalendáře')} />}
          {isMuj && n > 0 && <h2 style={{ margin: '6px 0 0', font: "700 22px 'Space Grotesk',SGFB,sans-serif" }}>{tr('Můj kalendář')}</h2>}

          {isMuj && n === 0 && (
            <div style={{ background: '#FFFFFF', border: '1px dashed #B9B5A8', borderRadius: 14, padding: 36, textAlign: 'center' }}>
              <p style={{ margin: '0 0 6px', fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 20, fontWeight: 600 }}>{tr('Zatím nemáš uložené žádné závody')}</p>
              <p style={{ margin: '0 0 16px', color: '#5A5F66' }}>{tr('U závodu klikni na „♡ Uložit závod“ a objeví se tady.')}</p>
              <button className="btn" onClick={() => setS((p) => ({ ...p, view: 'seznam' }))}>{tr('Procházet závody')}</button>
            </div>
          )}

          {(s.view === 'seznam' || isRes || isMuj) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {isRes && <p style={{ margin: 0, fontSize: 14, color: '#4A4F56' }}>{tr('Chceš si zapsat čas nebo přidat výsledkovku?')} <a href="/navody/" onClick={(e) => { e.preventDefault(); go('/navody/') }} style={{ color: '#C2410C', fontWeight: 600 }}>{tr('Ukážeme ti jak')}</a></p>}
              {(isMuj ? [...shown.filter((r) => !isPast(r)), ...shown.filter(isPast).reverse()] : shown).map((r, i, arr) => {
                const wl = isRes ? weekLabel(r.from) : null
                const head = isRes && (i === 0 || weekLabel(arr[i - 1].from).key !== wl.key)
                const mHead = isMuj && (i === 0 || isPast(arr[i - 1]) !== isPast(r))
                return <div key={r.id} style={{ display: 'contents' }}>
                  {head && <h2 className="wkhead">{wl.label}<span>{res.filter((x) => weekLabel(x.from).key === wl.key).length}</span></h2>}
                  {mHead && <h2 className="wkhead">{isPast(r) ? tr('Moje výsledky') : tr('Nadcházející závody')}<span>{res.filter((x) => isPast(x) === isPast(r)).length}</span></h2>}
                  <RaceCard r={r} km={kmOf(r)} loc={home.name} saved={!!user && saved.includes(r.id)} onSave={() => toggleSave(r.id)} mob={mob} {...cardProps(r)} />
                  {isMuj && !isPast(r) && r.tracks.length > 1 && <TrackPick r={r} value={myDist[r.id]} onPick={(km) => putDist(r.id, km)} />}
                  {isMuj && isPast(r) && <MyResult key={'res-' + r.id + (myRes[r.id] ? '1' : '0')} r={r} value={myRes[r.id]} onSave={(v) => putResult(r.id, v)} />}
                </div>
              })}
              {!isMuj && n > s.limit && <button className="ghost" onClick={() => setS((p) => ({ ...p, limit: p.limit + PAGE }))} style={{ alignSelf: 'center', minHeight: 44, padding: '0 22px' }}>Zobrazit další ({n - s.limit})</button>}
              {!isMuj && n === 0 && (
                <div style={{ background: '#FFFFFF', border: '1px dashed #B9B5A8', borderRadius: 14, padding: 36, textAlign: 'center' }}>
                  <p style={{ margin: '0 0 6px', fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 20, fontWeight: 600 }}>{isRes ? tr('Žádné doběhnuté závody pro tyto filtry') : tr('Žádný závod neodpovídá filtrům')}</p>
                  <p style={{ margin: '0 0 16px', color: '#5A5F66' }}>{tr('Zkus rozšířit vzdálenost nebo ubrat některý filtr.')}</p>
                  <button className="btn" onClick={reset}>{tr('Zrušit filtry')}</button>
                </div>
              )}
            </div>
          )}

          {s.view === 'seznam' && !isMuj && (
            <section aria-labelledby="kraje-h" style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
              <h2 id="kraje-h" style={{ margin: 0, font: "700 22px 'Space Grotesk',SGFB,sans-serif" }}>{tr('Závody podle kraje')}</h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {KRAJE.map((k) => <a key={k} className="chip" href={regionPath(k)} onClick={(e) => { e.preventDefault(); go(regionPath(k)) }} style={{ textDecoration: 'none', color: '#22252A', display: 'inline-flex', alignItems: 'center' }}>{regionLabel(k)}</a>)}
                <a className="chip" href="/zavody/" onClick={(e) => { e.preventDefault(); go('/zavody/') }} style={{ textDecoration: 'none', color: '#C2410C', borderColor: '#C2410C', display: 'inline-flex', alignItems: 'center' }}>{tr('Města, měsíce a délky →')}</a>
              </div>
            </section>
          )}

          {s.view === 'mapa' && !isMuj && (
            <>
              <Suspense fallback={<div style={{ height: mob ? '62vh' : 600, background: '#E9E6DD', borderRadius: 14 }} />}><MapView races={res} home={home} height={mob ? '62vh' : 600} onOpen={(id) => { const r = RACES.find((x) => x.id === id); if (r) { setS((p) => ({ ...p, view: 'seznam', q: r.name, limit: PAGE })); window.scrollTo(0, 0) } }} /></Suspense>
              <p style={{ margin: 0, fontSize: 12.5, color: '#5A5F66' }}>{tr('Body jsou podle obce (střed), ne přesné místo startu. Klepnutím na název závodu ho otevřeš v seznamu.')}</p>
            </>
          )}

          </>)}
          <Footer go={go} onContact={() => setReport('msg')} mob={mob} />
        </main>
      </div>

      {mob && (
        <nav className="mnav" aria-label={tr('Zobrazení')}>
          <button className={s.view === 'seznam' && !routed ? 'on' : ''} onClick={() => goView('seznam')}><Icon size={20} d={<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />} />{tr('Kalendář')}</button>
          <button className={isRes ? 'on' : ''} onClick={() => goView('vysledky')}><Icon size={20} d={<><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" /></>} />{tr('Výsledky')}</button>
          <button className={s.view === 'mapa' ? 'on' : ''} onClick={() => goView('mapa')}><Icon size={20} d={<><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></>} />{tr('Mapa')}</button>
          <button className={pageKind === 'trenink' ? 'on' : ''} onClick={() => go('/trenink/')}><Icon size={20} d={<path d="M3 12h4l3-8 4 16 3-8h4" />} />{tr('Trénink')}</button>
          <button className={isMuj ? 'on' : ''} onClick={() => goView('muj')}><Icon size={20} d={<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></>} />{tr('Můj profil')}</button>
        </nav>
      )}

      {mob && sheet && (
        <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="shTitle">
          <div className="shead">
            <h2 id="shTitle">{tr('Filtry')}</h2>
            <button className="xbtn" onClick={() => setSheet(false)} aria-label={tr('Zavřít filtry')}><Icon size={16} w={2.4} d={<path d="M6 6l12 12M18 6L6 18" />} /></button>
          </div>
          <div className="sbody">{filterPanel}</div>
          <div className="sfoot">
            <button className="ghost" onClick={reset} disabled={!active.length}>{tr('Zrušit vše')}</button>
            <button className="btn" onClick={() => { setSheet(false); window.scrollTo(0, 0) }}>{tr('Zobrazit')} {countLabel}</button>
          </div>
        </div>
      )}

      {report === 'msg' ? <ContactModal onClose={() => setReport(null)} /> : report && <ReportModal race={report} onClose={() => setReport(null)} />}
      {addRes && <Suspense fallback={null}><AddResults r={addRes} onAdded={(u) => { putResLink(addRes.id, u); setVer((v) => v + 1) }} onClose={() => setAddRes(null)} /></Suspense>}
      {invite && <Suspense fallback={null}><InviteCard r={invite} km={myDist[invite.id]} toast={toast} onClose={() => setInvite(null)} /></Suspense>}
      {toastMsg && <div role="status" style={{ position: 'fixed', left: '50%', bottom: mob ? 84 : 28, transform: 'translateX(-50%)', background: '#15171A', color: '#fff', padding: '10px 16px', borderRadius: 10, fontSize: 14, zIndex: 90, boxShadow: '0 8px 24px rgba(0,0,0,.25)' }}>{toastMsg}</div>}
      {addOpen && <Suspense fallback={null}><AddRace onClose={() => setAddOpen(false)} onAdded={putRace} placeNames={PLACE_NAMES} cities={CITIES} user={user} onLogin={() => { setAddOpen(false); openAuth('login') }} /></Suspense>}
      {editRow && <Suspense fallback={null}><AddRace key={editRow.id} edit={editRow} onClose={() => setEditRow(null)} onAdded={putRace} onDeleted={(id) => { dropRace(id); toast(tr('Závod je smazaný.')) }} placeNames={PLACE_NAMES} cities={CITIES} user={user} /></Suspense>}

      {auth.open && (
        <div onClick={(e) => { if (e.target === e.currentTarget) closeAuth() }} style={{ position: 'fixed', inset: 0, background: 'rgba(21,23,26,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 50 }}>
          <div role="dialog" aria-modal="true" aria-labelledby="authTitle" style={{ background: '#FFFFFF', borderRadius: 16, maxWidth: 420, width: '100%', padding: 24, display: 'flex', flexDirection: 'column', gap: 14, maxHeight: '92vh', overflow: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <h2 id="authTitle" style={{ margin: 0, fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 24 }}>{auth.mode === 'newpass' ? tr('Nastav si nové heslo') : isReg ? tr('Vytvořit účet') : tr('Přihlásit se')}</h2>
                <p style={{ margin: '6px 0 0', fontSize: 14, color: '#4A4F56', lineHeight: 1.5 }}>{auth.mode === 'newpass' ? tr('Přihlásili jsme tě přes odkaz z e-mailu. Teď si zvol nové heslo, ať se příště přihlásíš normálně.') : auth.pending ? tr('Pro uložení závodu do tvého kalendáře se přihlas nebo si založ účet.') : isReg ? tr('Ukládej si závody do vlastního kalendáře.') : tr('Vítej zpátky. Tvůj kalendář závodů na tebe čeká.')}</p>
              </div>
              <button className="xbtn" onClick={closeAuth} aria-label={tr('Zavřít')}><Icon size={16} w={2.4} d={<path d="M6 6l12 12M18 6L6 18" />} /></button>
            </div>
            {auth.mode === 'newpass' ? (<>
              <div className="fld"><label htmlFor="fnew">{tr('Nové heslo')}</label><input id="fnew" type="password" value={auth.pass} onChange={(e) => setAuth((a) => ({ ...a, pass: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter') doNewPass() }} placeholder={tr('alespoň 8 znaků')} autoComplete="new-password" autoFocus style={{ font: '500 15px Inter,InterFB,sans-serif', border: '1px solid #D9D6CC', borderRadius: 10, minHeight: 44, padding: '0 12px' }} /></div>
              {auth.error && <p role="alert" style={{ margin: 0, fontSize: 14, color: '#B42318' }}>{auth.error}</p>}
              <button className="btn" disabled={auth.busy} onClick={doNewPass} style={{ width: '100%', minHeight: 46, fontSize: 15 }}>{auth.busy ? tr('Ukládám…') : tr('Uložit nové heslo')}</button>
            </>) : (<>
            {PROVIDERS.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{PROVIDERS.map((p) => <button key={p} className={'gbtn pv-' + p} disabled={auth.busy} onClick={() => doProvider(p)}>{tr('Pokračovat přes ') + PLABEL[p]}</button>)}</div>}
            {PROVIDERS.length > 0 && <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#5A5F66', fontSize: 13 }}><span style={{ flex: 1, height: 1, background: '#E2E0D8' }} />{tr('nebo e-mailem')}<span style={{ flex: 1, height: 1, background: '#E2E0D8' }} /></div>}
            {isReg && <div className="fld"><label htmlFor="fname">{tr('Jméno')}</label><input id="fname" type="text" value={auth.name} onChange={(e) => setAuth((a) => ({ ...a, name: e.target.value }))} placeholder={tr('Jak ti máme říkat')} autoComplete="name" /></div>}
            <div className="fld"><label htmlFor="femail">{tr('E-mail')}</label><input id="femail" type="email" value={auth.email} onChange={(e) => setAuth((a) => ({ ...a, email: e.target.value }))} placeholder={tr('jmeno@email.cz')} autoComplete="email" /></div>
            <div className="fld"><label htmlFor="fpass">{tr('Heslo')}</label><input id="fpass" type="password" value={auth.pass} onChange={(e) => setAuth((a) => ({ ...a, pass: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter') doEmail() }} placeholder={tr('alespoň 8 znaků')} autoComplete={isReg ? 'new-password' : 'current-password'} style={{ font: '500 15px Inter,InterFB,sans-serif', border: '1px solid #D9D6CC', borderRadius: 10, minHeight: 44, padding: '0 12px' }} /></div>
            {auth.error && <p role="alert" style={{ margin: 0, fontSize: 14, color: '#B42318' }}>{auth.error}</p>}
            {auth.info && <p role="status" style={{ margin: 0, fontSize: 14, color: '#24502F' }}>{auth.info}</p>}
            <button className="btn" disabled={auth.busy} onClick={doEmail} style={{ width: '100%', minHeight: 46, fontSize: 15 }}>{auth.busy ? 'Moment…' : isReg ? tr('Vytvořit účet') : tr('Přihlásit se')}</button>
            {!isReg && <button className="linkbtn" onClick={doReset} style={{ alignSelf: 'center', fontWeight: 500, fontSize: 13 }}>{tr('Zapomenuté heslo? Pošleme odkaz na e-mail')}</button>}
            <p style={{ margin: 0, fontSize: 14, textAlign: 'center', color: '#4A4F56' }}>{isReg ? tr('Už máš účet?') : tr('Ještě nemáš účet?')} <button className="linkbtn" onClick={() => setAuth((a) => ({ ...a, mode: isReg ? 'login' : 'register', error: '', info: '' }))}>{isReg ? tr('Přihlas se') : 'Zaregistruj se'}</button></p>
            {(isReg || PROVIDERS.length > 0) && <p style={{ margin: 0, fontSize: 12.5, color: '#5A5F66', lineHeight: 1.5, textAlign: 'center' }}>{tr('Založením účtu souhlasíš s ')}<a href="/podminky/" target="_blank" style={{ color: '#C2410C' }}>{tr('podmínkami')}</a>{tr('. Jak nakládáme s údaji, popisuje ')}<a href="/ochrana-udaju/" target="_blank" style={{ color: '#C2410C' }}>{tr('ochrana osobních údajů')}</a>.</p>}
            {DEMO && <p style={{ margin: 0, fontSize: 12, color: '#5A5F66', lineHeight: 1.5, borderTop: '1px solid #EEECE5', paddingTop: 12 }}>{tr('Testovací verze: přihlášení zatím běží jen v tomto prohlížeči, nic se neodesílá.')}</p>}
            </>)}
          </div>
        </div>
      )}
    </div>
  )
}

// zdroje termínu: jeden krátký řádek, po kliknutí se rozbalí všechny (dlouhý seznam jinak zúžil obsah karty)
function RaceSources({ src }) {
  return (
    <details className="srcd">
      <summary>{tr('Zdroj termínu')}{src.length > 1 ? ' (' + src.length + ')' : ''}</summary>
      <ul>
        {src.map((x) => <li key={x[0] + x[1]}>{x[1] ? <a href={x[1]} target="_blank" rel="noopener">{x[0]}</a> : x[0]}</li>)}
        <li><a href="/o-projektu/">{tr('Přehled všech zdrojů dat')}</a></li>
      </ul>
    </details>
  )
}

function RaceCard({ r, km, loc, saved, onSave, mob, onOpen, onShare, onReport, onEdit, onInvite, onResults, own0 = true, initOpen = false }) {
  const going = !((r.to || r.from) < TODAY) && r.going >= 2 ? <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: '#7C2D12' }}>👟 {tr('V kalendáři ho má')} {r.going} {r.going < 5 ? tr('běžci') : tr('běžců')}</p> : null
  const social = initOpen && !((r.to || r.from) < TODAY) ? <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}><button className="ghost" onClick={onInvite} style={{ borderColor: '#C2410C', color: '#C2410C' }}>{tr('Pozvat kamarády')}</button>{going}</div> : going
  // v den závodu (od startu) už jde přidat výsledky, i když je závod do půlnoci ještě v kalendáři
  const ran = (r.to || r.from) < TODAY || ((r.to || r.from) === TODAY && (!!r.to || !r.start || new Date().getHours() * 60 + new Date().getMinutes() >= parseInt(r.start, 10) * 60 + +(r.start.split(':')[1] || 0)))
  const addResBtn = initOpen && ran && !r.resUrl ? <button className="linkbtn" onClick={onResults} style={{ fontSize: 14, alignSelf: mob ? 'flex-start' : 'center' }}>+ {tr('Přidat výsledky závodu')}</button> : null
  const [open, setOpen] = useState(initOpen)
  // vlastní popis složený z údajů o závodě – jen na stránce závodu (v seznamu by opakoval kartu)
  const desc = initOpen ? <p className="rdesc full">{describeRace(r, regionLabel(r.region), getLang())}</p> : null
  const nameLink = (st) => <><a href={'/zavod/' + r.id + '/'} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onOpen && onOpen() }} style={{ color: 'inherit', textDecoration: 'none', ...st }}>{r.name}</a>{RECOMMENDED.has(r.id) && <span className="recb">★ TOP</span>}{FORYOU.has(r.id) && <span className="recb fyb">👍 {tr('Pro tebe')}</span>}</>
  const warn = r.reported >= 2 ? <span className="tag" style={{ background: '#FDECEC', color: '#912018', marginLeft: 6 }}>{tr('⚠ Nahlášeno jako možná zrušené – ověř u pořadatele')}</span> : null
  const d = new Date(r.from + 'T12:00:00')
  const d2 = r.to ? new Date(r.to + 'T12:00:00') : null
  // přesné místo startu známe jen u části závodů, jinak bod leží ve středu obce
  const navNote = r.gps ? null : <span style={{ fontSize: 12.5, color: '#5A5F66', flexBasis: '100%', textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>{tr('Navigace vede do obce. Přesné místo startu najdeš u pořadatele.')}</span>
  const placeFull = !r.venue ? r.place : r.venue.startsWith(r.place.split(/ – |,/)[0]) ? r.venue : r.place + ' – ' + r.venue
  const terr = terrainOf(r)
  let trackNote = r.note || ''
  if (r.tracksYear < 2027) trackNote = (trackNote ? trackNote + ' · ' : '') + tr('tratě podle ročníku ') + r.tracksYear
  const lk = r.links || {}
  const mins = Math.round(km / 65 * 60 + 10)
  const travel = km <= 5 ? (own0 ? tr('Start kousek od vás') : tr('Praha a okolí')) : '≈ ' + (mins >= 60 ? Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min' : mins + ' min') + tr(' autem z: ') + loc
  const ymd = r.from.replace(/-/g, '')
  const e = new Date((r.to || r.from) + 'T12:00:00'); e.setDate(e.getDate() + 1)
  const p2 = (x) => (x < 10 ? '0' : '') + x
  let gdates = ymd + '/' + e.getFullYear() + p2(e.getMonth() + 1) + p2(e.getDate())
  if (r.start && !r.to) { const [h, m] = r.start.split(':'); const h0 = parseInt(h, 10); gdates = ymd + 'T' + p2(h0) + m + '00/' + ymd + 'T' + p2(Math.min(h0 + 3, 23)) + m + '00' }
  const where = placeFull + ', ' + regionLabel(r.region)
  const past = isPast(r)
  const rl = resultLink(r)
  // Výsledky: v seznamu vedou na naši stránku závodu, na ní nejdřív na web pořadatele, archiv (ČAS apod.) až jako druhá možnost
  const own = r.webOwn ? { label: tr('Výsledky na webu závodu'), host: r.web.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: r.web } : null
  const sent = r.resUrl ? { label: tr('Výsledky závodu'), host: r.resUrl.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: r.resUrl } : null
  const resMain = sent || own || rl
  const resAlt = !sent && own && rl && rl.url !== r.web ? rl : null
  const page = '/zavod/' + r.id + '/'
  // hlavní odkaz: web závodu → propozice → naše stránka závodu (závod přidaný ručně web mít nemusí)
  const more = r.web ? [r.webOwn ? tr('Web závodu') : tr('Detail závodu'), r.web] : lk.prop ? [tr('Propozice'), lk.prop[1]] : initOpen ? null : [tr('Detail závodu'), page, true]
  const openPage = (e) => { e.preventDefault(); onOpen && onOpen() }
  const gcal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(r.name) + '&dates=' + gdates + '&ctz=Europe/Prague&location=' + encodeURIComponent(where) + '&details=' + encodeURIComponent((r.web || '') + (lk.reg ? ' · přihláška: ' + lk.reg[1] : ''))

  if (mob) {
    const main = past ? (!initOpen ? [tr('Výsledky'), page, true] : resMain ? [resMain.label, resMain.url] : more) : sent ? [sent.label, sent.url] : lk.reg ? [tr('Přihláška'), lk.reg[1]] : more
    const shortDow = d2 ? DOW[d.getDay()].slice(0, 2) + '–' + DOW[d2.getDay()].slice(0, 2) : DOW[d.getDay()].slice(0, 2)
    return (
      <article className="mcard">
        <div className="mrow" onClick={() => setOpen(!open)}>
          <div className="mdate">
            <b>{d2 ? d.getDate() + '.–' + d2.getDate() + '.' : d.getDate() + '.'}</b>
            <span>{MON[d.getMonth()]}</span>
            <small>{shortDow}</small>
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3>{nameLink()}</h3>
            <p className="mplace">{r.place.split(' – ')[0]} · {km <= 5 ? (own0 ? tr('kousek od tebe') : tr('Praha a okolí')) : '≈ ' + km + ' km' + (own0 ? '' : tr(' od Prahy'))}{r.start ? ' · ' + r.start : ''}</p>
            <div className="mtrk">
              <span className={'surf s-' + r.surface}>{SURFLAB[r.surface] || r.surface}</span>
              {r.tracks.slice(0, 4).map((t, i) => <span key={i} className="trk"><b>{fmtKm(t[0])} km</b></span>)}
              {r.tracks.length > 4 && <span className="trk">+{r.tracks.length - 4}</span>}
            </div>
          </div>
          <button className={saved ? 'mheart on' : 'mheart'} aria-pressed={saved} aria-label={saved ? tr('Odebrat z mého kalendáře') : tr('Uložit do mého kalendáře')} onClick={(e) => { e.stopPropagation(); onSave() }}>{saved ? '♥' : '♡'}</button>
        </div>
        {initOpen && desc && <div>{desc}</div>}
        {social}
        {addResBtn}
        <div className="mact">
          {!main ? null : main[2] ? <a className="btn" href={main[1]} onClick={openPage}>{main[0]}</a> : <a className={lk.reg || sent || (past && resMain) ? 'btn' : 'ghost'} href={main[1]} target="_blank" rel="noopener">{main[0]}</a>}
          {past ? (r.webOwn ? <a className="ghost" href={r.web} target="_blank" rel="noopener">{tr('Web')}</a> : null) : <a className="ghost" {...navLink(r)}>{tr('Navigovat')}</a>}
          <button className="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? tr('Méně') : tr('Více')}</button>
        </div>
        {open && (
          <div className="mmore">
            {past && initOpen && resAlt && <p style={{ margin: 0, fontSize: 13, color: '#4A4F56' }}>{tr('Výsledky jsou i v archivu: ')}<a href={resAlt.url} target="_blank" rel="noopener">{resAlt.host}</a></p>}
            {past && r.resReady === false && <p style={{ margin: 0, fontSize: 13, color: '#4A4F56' }}>{tr('Pořadatel je možná ještě nenahrál výsledky, zkus to později.')}</p>}
            <p style={{ margin: 0 }}><span className={past ? 'tag' : r.status === 'oficialni' || r.plat.length > 1 ? 'tag ok' : 'tag est'}>{past ? tr('Doběhnuto') : r.user ? tr('Přidáno běžcem') : r.status === 'oficialni' ? tr('✓ Oficiální termín') : r.plat.length > 1 ? tr('✓ Ve ') + r.plat.length + tr(' termínovkách') : tr('Z agregátoru – ověř u pořadatele')}</span>{r.series ? <span className="tag" style={{ marginLeft: 6 }}>{r.series}</span> : null}{warn}</p>
            <p style={{ margin: 0 }}>{placeFull}, {regionLabel(r.region)} · {travel}</p>
            <p style={{ margin: 0 }}>{r.start ? tr('Start ') + r.start : tr('Čas startu zatím nezveřejněn')}{r.kids ? tr(' · dětské závody') : ''}{r.fee ? tr(' · startovné ') + r.fee : ''}</p>
            {(r.tracks.some((t) => t[1] !== null) || r.flags.length > 0) && <div className="mtrk">{r.tracks.filter((t) => t[1] !== null).map((t, i) => <span key={i} className="trk">{fmtKm(t[0])} km · ↑ {t[1]} m</span>)}{r.flags.map((f) => <span key={f} className="trk">{f}</span>)}</div>}
            {trackNote && <p style={{ margin: 0, fontSize: 12.5, color: '#5A5F66' }}>{trackNote}</p>}
            <div className="mlinks">
              {lk.reg && r.web && <a href={r.web} target="_blank" rel="noopener">{r.webOwn ? tr('Web závodu') : tr('Detail závodu')}</a>}
              {lk.prop && <a href={lk.prop[1]} target="_blank" rel="noopener">{tr('Propozice')}</a>}
              {lk.start && <a href={lk.start[1]} target="_blank" rel="noopener">{tr('Startovka')}</a>}
              {lk.res && !past && <a href={lk.res[1]} target="_blank" rel="noopener">{tr('Minulé ročníky')}</a>}
            </div>
            <div className="mlinks"><span>{tr('Navigace:')}</span>
              <a href={mapyUrl(r)} target="_blank" rel="noopener">{tr('Mapy.cz')}</a>
              <a href={googleUrl(r)} target="_blank" rel="noopener">{tr('Google')}</a>
              <a href={wazeUrl(r)} target="_blank" rel="noopener">{tr('Waze')}</a>
              {navNote}
            </div>
            <div className="mlinks"><span>{tr('Do kalendáře:')}</span>
              <a href={gcal} target="_blank" rel="noopener">{tr('Google')}</a>
              <button onClick={() => downloadIcs([r], r.id + '.ics', r.name)}>Apple / Outlook</button>
            </div>
            <div className="mlinks"><button onClick={onShare}>{tr('Sdílet')}</button>{onEdit ? <button onClick={onEdit}>{tr('Upravit závod')}</button> : <button onClick={onReport}>{tr('Nahlásit chybu')}</button>}</div>
            {initOpen && <RaceSources src={r.src} />}
          </div>
        )}
      </article>
    )
  }

  return (
    <article className="card">
      <div className="dateb">
        <span style={{ fontFamily: "'Space Grotesk',SGFB,sans-serif", fontWeight: 700, fontSize: d2 ? 18 : 28, lineHeight: d2 ? 1.1 : 1 }}>{d2 ? d.getDate() + '.–' + d2.getDate() + '.' : d.getDate() + '.'}</span>
        <span style={{ fontSize: 13, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.06em', marginTop: 3 }}>{MON[d.getMonth()]}</span>
        <span style={{ fontSize: 12, color: '#5A5F66' }}>{d2 ? DOW[d.getDay()].slice(0, 2) + '–' + DOW[d2.getDay()].slice(0, 2) : DOW[d.getDay()]}</span>
      </div>
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span className={'surf s-' + r.surface}>{SURFLAB[r.surface] || r.surface}</span>
          {terr && <span className="tag">{TERRLAB[terr]}</span>}
          {r.series && <span className="tag">Seriál {r.series}</span>}
          {past ? <span className="tag done">{tr('✓ Doběhnuto')}</span> : <span className={r.status === 'oficialni' || r.plat.length > 1 ? 'tag ok' : 'tag est'}>{r.user ? tr('Přidáno běžcem – k ověření') : r.status === 'oficialni' ? tr('✓ Oficiální termín') : r.plat.length > 1 ? tr('✓ Shoduje se ve ') + r.plat.length + tr(' termínovkách') : tr('Termín z agregátoru – k ověření')}</span>}
          {warn}
        </div>
        <h3 style={{ margin: 0, fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 21, fontWeight: 600 }}>{nameLink()}</h3>
        {desc}
        {social}
        <p style={{ margin: 0, fontSize: 14, color: '#4A4F56', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Icon d={<><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>} />
          <a className="plink" href={'https://www.google.com/maps/search/?api=1&query=' + (r.gps || !r.venue ? r.lat + ',' + r.lon : encodeURIComponent(placeFull))} target="_blank" rel="noopener">{placeFull}</a>, {regionLabel(r.region)} · {km <= 5 ? (own0 ? tr('kousek od vás') : tr('Praha a okolí')) : '≈ ' + km + (own0 ? tr(' km od vás') : ' km' + tr(' od Prahy'))}
        </p>
        <p className="times">
          <Icon d={<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>} />
          <span>{r.start ? tr('Start ') + r.start : tr('Čas startu zatím nezveřejněn')}</span>
          {r.kids && <span className="kids">{tr('Dětské závody')}</span>}
          {r.fee && <span style={{ color: '#4A4F56' }}>· Startovné {r.fee}</span>}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {r.tracks.map((t, i) => <span key={i} className="trk"><b>{fmtKm(t[0])} km</b>{t[1] !== null ? ' · ↑ ' + t[1] + ' m' : ''}</span>)}
          {r.flags.map((f) => <span key={f} className="trk">{f}</span>)}
          {trackNote && <span style={{ fontSize: 12.5, color: '#5A5F66' }}>{trackNote}</span>}
        </div>
        {past ? (
          <div className="acts">
            <div className="agrp">
              <span className="alab">{tr('Výsledky')}</span>
              {!initOpen ? <a className="act hot" href={page} onClick={openPage}>{tr('Výsledky závodu')}<small>{tr('na Rundaru')}</small></a>
                : resMain ? <><a className="act hot" href={resMain.url} target="_blank" rel="noopener">{resMain.label}<small>{resMain.host}</small></a>{resAlt && <a className="act" href={resAlt.url} target="_blank" rel="noopener">{tr('Archiv výsledků')}<small>{resAlt.host}</small></a>}</>
                : <span className="none">{tr('Odkaz na výsledky zatím nemáme')}</span>}
              {r.resReady === false && <span className="none">{tr('pořadatel je možná ještě nenahrál')}</span>}
              {addResBtn}
            </div>
          </div>
        ) : (<>
        {(sent || addResBtn) && <div className="acts"><div className="agrp">
          <span className="alab">{tr('Výsledky')}</span>
          {sent ? <a className="act hot" href={sent.url} target="_blank" rel="noopener">{sent.label}<small>{sent.host}</small></a> : addResBtn}
        </div></div>}
        <div className="acts">
          <div className="agrp">
            <span className="alab">{tr('Závod online')}</span>
            {lk.reg && <a className="act hot" href={lk.reg[1]} target="_blank" rel="noopener">{tr('Přihláška')}<small>{lk.reg[0]}</small></a>}
            {lk.start && <a className="act" href={lk.start[1]} target="_blank" rel="noopener">{tr('Startovka')}<small>{lk.start[0]}</small></a>}
            {lk.res && <a className="act" href={lk.res[1]} target="_blank" rel="noopener">{tr('Minulé ročníky')}<small>{tr('výsledky')}</small></a>}
            {lk.prop && <a className="act" href={lk.prop[1]} target="_blank" rel="noopener">{tr('Propozice')}<small>{tr('soubor')}</small></a>}
            {!lk.reg && !lk.start && !lk.res && !lk.prop && <span className="none">{tr('Přihlášky a výsledky zatím nenapojené')}</span>}
          </div>
        </div>
        <div className="acts">
          <div className="agrp">
            <span className="alab">{tr('Navigovat')}</span>
            <a className="act" href={mapyUrl(r)} target="_blank" rel="noopener">{tr('Mapy.cz')}</a>
            <a className="act" href={googleUrl(r)} target="_blank" rel="noopener">{tr('Google')}</a>
            <a className="act" href={wazeUrl(r)} target="_blank" rel="noopener">{tr('Waze')}</a>
          </div>
          <div className="agrp">
            <span className="alab">{tr('Do kalendáře')}</span>
            <a className="act" href={gcal} target="_blank" rel="noopener">{tr('Google')}</a>
            <button className="act" onClick={() => downloadIcs([r], r.id + '.ics', r.name)}>Apple / Outlook</button>
          </div>
          <span style={{ fontSize: 13, color: '#5A5F66' }}>{travel}</span>
          {navNote}
        </div>
        </>)}
      </div>
      <div className="cside" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, minWidth: 170 }}>
        {past && !initOpen ? <a className="btn" href={page} onClick={openPage}>{tr('Výsledky')}</a>
          : past && resMain ? <a className="btn" href={resMain.url} target="_blank" rel="noopener">{tr('Výsledky')}</a>
          : !more ? null : more[2] ? <a className="btn" href={page} onClick={openPage}>{more[0]}</a> : <a className="btn" href={more[1]} target="_blank" rel="noopener">{more[0]}</a>}
        {past && r.webOwn && !initOpen && <a className="srcl" href={r.web} target="_blank" rel="noopener">{tr('Web závodu')}</a>}
        {!r.webOwn && <span className="srcl" style={{ textAlign: 'right' }}>{tr('web pořadatele zatím nemáme')}</span>}
        <button className={saved ? 'ghost saved' : 'ghost'} aria-pressed={saved} onClick={onSave} style={{ minHeight: 36, fontSize: 13 }}>{saved ? tr('♥ V mém kalendáři') : tr('♡ Uložit závod')}</button>
        <span style={{ display: 'flex', gap: 10 }}><button className="linkbtn" onClick={onShare} style={{ fontSize: 13 }}>{tr('Sdílet')}</button>{onEdit ? <button className="linkbtn" onClick={onEdit} style={{ fontSize: 13 }}>{tr('Upravit závod')}</button> : <button className="linkbtn" onClick={onReport} style={{ fontSize: 13, color: '#5A5F66' }}>{tr('Nahlásit chybu')}</button>}</span>
        {initOpen && <RaceSources src={r.src} />}
      </div>
    </article>
  )
}
