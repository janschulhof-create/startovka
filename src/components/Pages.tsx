// @ts-nocheck
/* Statické stránky (o projektu, GDPR, podmínky), patička, hlášení chyb a sdílení. */
import { useEffect, useRef, useState } from 'react'
import { tr, getLang } from '../lib/i18n'
import { RACES } from '../data/races'
import { supabase } from '../lib/auth'

const EN = () => getLang() === 'en'
const H2 = { margin: '22px 0 8px', fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 20 }
const P = { margin: '0 0 10px', fontSize: 15, lineHeight: 1.65, color: '#33373D', maxWidth: '75ch' }
const BOX = { background: '#FFFFFF', border: '1px solid #E2E0D8', borderRadius: 14, padding: '22px 22px 18px' }

export const SITE = 'https://www.rundar.run'
export const raceUrl = (r) => '/zavod/' + r.id + '/'

/** Anonymní identifikátor prohlížeče – jen aby jeden člověk nemohl hlášení „nafouknout“. */
function clientId() {
  try { let c = localStorage.getItem('startovka.cid'); if (!c) { c = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('startovka.cid', c) } return c } catch { return null }
}

export async function shareRace(r, toast) {
  const url = SITE + raceUrl(r)
  const title = r.name
  try {
    if (navigator.share) { await navigator.share({ title, text: r.name + ' – ' + r.place.split(' – ')[0], url }); return }
  } catch (e) { if (e && e.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(url); toast(tr('Odkaz zkopírován – vlož ho kamarádům.')) } catch { window.prompt(tr('Zkopíruj odkaz:'), url) }
}

/** Načte počty hlášení a označí / skryje problematické závody. */
export async function loadReports() {
  if (!supabase) return false
  const { data } = await supabase.from('race_report_counts').select('race_id,n').limit(5000)
  if (!data) return false
  const m = {}; data.forEach((x) => { m[x.race_id] = x.n })
  let ch = false
  RACES.forEach((r) => { const n = m[r.id] || 0; if (n !== (r.reported || 0)) { r.reported = n; ch = true } })
  return ch
}

/** Kolik lidí má závod uložený (jen součty od 2 lidí, nikdy kdo). */
export async function loadCounts() {
  if (!supabase) return false
  const { data } = await supabase.rpc('race_save_counts')
  if (!Array.isArray(data)) return false
  const m = {}; data.forEach((x) => { m[x.race_id] = Number(x.n) })
  let ch = false
  RACES.forEach((r) => { const n = m[r.id] || 0; if (n !== (r.going || 0)) { r.going = n; ch = true } })
  return ch
}

const REASONS = [
  ['neexistuje', 'Závod neexistuje / je vymyšlený'],
  ['zruseno', 'Závod je zrušený'],
  ['termin', 'Špatné datum nebo čas'],
  ['misto', 'Špatné místo'],
  ['duplicita', 'Je tu dvakrát'],
  ['spam', 'Spam / nevhodný obsah'],
  ['nezakonny', 'Nezákonný obsah (autorská práva, osobní údaje…)'],
  ['jine', 'Něco jiného'],
]

export const MAIL = 'ahoj@rundar.run'
const mailto = (subject, body = '') => 'mailto:' + MAIL + '?subject=' + encodeURIComponent(subject) + (body ? '&body=' + encodeURIComponent(body) : '')

/** „Napsat nám“ – vždy e-mail na ahoj@rundar.run (žádný formulář). Kdo nemá poštovní program, adresu zkopíruje. */
export function ContactModal({ onClose }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(MAIL); setCopied(true) } catch { const el = document.getElementById('cmail'); if (el) { const g = getSelection(); g.removeAllRanges(); const a = document.createRange(); a.selectNodeContents(el); g.addRange(a) } }
  }
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose() }} style={{ position: 'fixed', inset: 0, background: 'rgba(21,23,26,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12, zIndex: 80 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="conTitle" style={{ background: '#FFFFFF', borderRadius: 16, maxWidth: 440, width: '100%', padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <h2 id="conTitle" style={{ margin: 0, fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 22 }}>{tr('Napsat nám')}</h2>
          <button className="xbtn" onClick={onClose} aria-label={tr('Zavřít')}>✕</button>
        </div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6 }}>{tr('Nápad, chyba nebo dotaz? Napiš nám e-mail:')}</p>
        <p id="cmail" className="notranslate" translate="no" style={{ margin: 0, fontSize: 19, fontWeight: 700, userSelect: 'all' }}>{MAIL}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a className="btn" href={mailto(tr('Zpráva z Rundaru'))} style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>{tr('Otevřít e-mail')}</a>
          <button className="ghost" onClick={copy} aria-live="polite">{copied ? tr('Zkopírováno ✓') : tr('Zkopírovat adresu')}</button>
        </div>
        <p style={{ margin: 0, fontSize: 13.5, color: '#5A5F66', lineHeight: 1.5 }}>{tr('Chybu u konkrétního závodu nahlásíš nejrychleji tlačítkem „Nahlásit chybu“ přímo u něj.')} <a href={mailto(tr('Nezákonný obsah na Rundaru'), tr('Co je nezákonné a proč:\n\nOdkaz na stránku:\n\nMoje jméno:\n\nV dobré víře prohlašuji, že jsou uvedené údaje a tvrzení pravdivé a úplné.'))} style={{ color: '#C2410C' }}>{tr('Nahlásit nezákonný obsah')}</a></p>
      </div>
    </div>
  )
}

export function ReportModal({ race, onClose }) {
  const [reason, setReason] = useState(race ? '' : 'zprava')
  const [note, setNote] = useState('')
  const [contact, setContact] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState(false)
  const [sure, setSure] = useState(false)
  const hp = useRef(null)
  const ill = reason === 'nezakonny'
  async function send() {
    setMsg('')
    if (!reason) return setMsg(tr('Vyber, co je špatně.'))
    if (!race && note.trim().length < 5) return setMsg(tr('Napiš nám pár slov.'))
    if (ill && note.trim().length < 20) return setMsg(tr('Popiš prosím, co je nezákonné a proč, a kde to je (odkaz).'))
    if (ill && !sure) return setMsg(tr('Potvrď prosím, že jsou údaje podle tebe pravdivé.'))
    if (hp.current && hp.current.value) { setDone(true); return }
    const LK = 'startovka.reports'; let log = []
    try { log = JSON.parse(localStorage.getItem(LK) || '[]').filter((x) => x.t > Date.now() - 864e5) } catch { /* ignore */ }
    if (race && log.some((x) => x.id === race.id)) return setMsg(tr('Tenhle závod už jsi nahlásil(a) – díky!'))
    if (log.length >= 15) return setMsg(tr('Dnes už jsi poslal(a) hodně hlášení, zkus to prosím zítra.'))
    if (!supabase) return setMsg(tr('Odesílání funguje jen na ostrém webu.'))
    setBusy(true)
    const { error } = await supabase.from('race_reports').insert({ race_id: race ? race.id : null, reason: ill ? 'jine' : reason, note: ((ill ? '[NEZÁKONNÝ OBSAH] ' : '') + note.trim()).slice(0, 1000) || null, contact: contact.trim().slice(0, 200) || null, client: clientId() })
    setBusy(false)
    if (error) return setMsg(tr('Odeslání se nepovedlo: ') + error.message)
    try { localStorage.setItem(LK, JSON.stringify([...log, { id: race ? race.id : '', t: Date.now() }])) } catch { /* ignore */ }
    setDone(true)
  }
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose() }} style={{ position: 'fixed', inset: 0, background: 'rgba(21,23,26,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12, zIndex: 80 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="repTitle" style={{ background: '#FFFFFF', borderRadius: 16, maxWidth: 460, width: '100%', padding: 22, display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '94vh', overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 id="repTitle" style={{ margin: 0, fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 22 }}>{race ? tr('Nahlásit chybu') : tr('Napsat nám')}</h2>
            {race && <p style={{ margin: '4px 0 0', fontSize: 14, color: '#4A4F56' }}>{race.name}</p>}
          </div>
          <button className="xbtn" onClick={onClose} aria-label={tr('Zavřít')}>✕</button>
        </div>
        {done ? (<>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6 }}>{ill ? tr('Hlášení nezákonného obsahu jsme přijali. Posoudí ho provozovatel, ne automat. Pokud jsi nechal(a) e-mail, dáme ti vědět, jak jsme rozhodli a proč.') : race ? tr('Díky! Hlášení jsme dostali. Když stejný problém nahlásí víc lidí, závod se automaticky označí nebo skryje.') : tr('Díky za zprávu! Pokud jsi nechal(a) kontakt, ozveme se.')}</p>
          <button className="btn" onClick={onClose}>{tr('Zavřít')}</button>
        </>) : (<>
          {race && <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {REASONS.map(([id, l]) => <label key={id} style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 15, minHeight: 34, cursor: 'pointer' }}><input type="radio" name="reason" checked={reason === id} onChange={() => setReason(id)} />{tr(l)}</label>)}
          </div>}
          <div className="fld"><label htmlFor="rnote">{ill ? tr('Co je nezákonné, proč a kde to je') : race ? tr('Poznámka (nepovinné)') : tr('Zpráva')}</label><textarea id="rnote" rows={race ? 3 : 5} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder={race ? tr('Např. správné datum je 12. 4.') : tr('Nápad, chyba, žádost o odstranění údajů…')} style={{ font: '500 15px Inter,InterFB,sans-serif', border: '1px solid #D9D6CC', borderRadius: 10, padding: 10, resize: 'vertical' }} /></div>
          <div className="fld"><label htmlFor="rcon">{ill ? tr('Jméno a e-mail (abychom ti mohli odpovědět)') : tr('Kontakt pro odpověď (nepovinné)')}</label><input id="rcon" type="text" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={200} placeholder={tr('e-mail')} autoComplete="email" /></div>
          <input ref={hp} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }} />
          {ill && <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, cursor: 'pointer' }}><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} style={{ marginTop: 3 }} />{tr('V dobré víře prohlašuji, že jsou uvedené údaje a tvrzení pravdivé a úplné.')}</label>}
          {msg && <p role="alert" style={{ margin: 0, fontSize: 14, color: '#B42318' }}>{msg}</p>}
          <button className="btn" disabled={busy} onClick={send} style={{ minHeight: 46 }}>{busy ? tr('Odesílám…') : tr('Odeslat')}</button>
          <p style={{ margin: 0, fontSize: 12, color: '#5A5F66' }}>{tr('Kontakt použijeme jen k odpovědi. Víc v sekci Ochrana osobních údajů.')}</p>
        </>)}
      </div>
    </div>
  )
}

export function Footer({ go, onContact, mob }) {
  const A = (p, l) => <a href={p} onClick={(e) => { e.preventDefault(); go(p) }} style={{ color: '#4A4F56' }}>{tr(l)}</a>
  return (
    <footer style={{ borderTop: '1px solid #E2E0D8', marginTop: 8, paddingTop: 16, display: 'flex', flexWrap: 'wrap', gap: '10px 18px', fontSize: 13.5, color: '#5A5F66', paddingBottom: mob ? 8 : 0 }}>
      <span style={{ fontWeight: 600, color: '#15171A' }}>Rundar</span>
      {A('/zavody/', 'Závody podle kraje a měsíce')}
      {A('/blog/', 'Blog')}
      {A('/navody/', 'Návody')}
      {A('/o-projektu/', 'O projektu a zdroje dat')}
      {A('/ochrana-udaju/', 'Ochrana osobních údajů')}
      {A('/podminky/', 'Podmínky')}
      <button className="linkbtn" onClick={onContact} style={{ fontWeight: 500, fontSize: 13.5, color: '#4A4F56', textDecoration: 'underline' }}>{tr('Napsat nám')}</button>
      <span style={{ flexBasis: '100%', fontSize: 12.5 }}>{tr('Termíny se mohou změnit – před závodem vždy ověř údaje u pořadatele.')}</span>
    </footer>
  )
}

function Back({ go }) {
  return <a href="/" onClick={(e) => { e.preventDefault(); go('/') }} style={{ color: '#C2410C', fontWeight: 600, textDecoration: 'none', fontSize: 15 }}>← {tr('Zpět na závody')}</a>
}

const SRC = [
  ['https://ceskybeh.cz/terminovka/', 'Český běh – termínovka ČAS', 'Oficiální termínovka ČAS: čas startu, místo, startovné, archiv výsledků.', 'cb'],
  ['https://www.stopnito.cz/zavody', 'stopnito.cz', 'Registrace, seznam přihlášených, výsledky, GPS tracking.', 'sn'],
  ['https://www.runczech.com', 'RunCzech', 'Vlastní registrace a výsledky seriálu.', 'rc'],
  ['https://behejlesy.cz', 'Běhej lesy', 'Vlastní registrace a výsledky seriálu.', 'bl'],
  ['https://www.behej.com/terminovka', 'behej.com', 'Termínovka s mapou; u závodů web pořadatele a čas startu.', 'bj'],
  ['https://www.svetbehu.cz/terminovka/', 'SvětBěhu.cz', 'Termínovka časopisu Svět běhu.', 'sb'],
  ['https://www.bezvabeh.cz/terminovka', 'BezvaBĚH.cz', 'Termínovka a výsledky.', 'bz'],
  ['https://running.life/terminovka/cesko', 'running.life', 'Celostátní termínovka – doplňuje závody ze všech krajů. Údaje ověřuj u pořadatele.', 'rl'],
  ['https://gotrail.run/', 'gotrail.run', 'Agregátor trailů – jen pro objevování.', 'gt'],
]

export function StaticPage({ kind, go, onContact }) {
  const en = EN()
  const cnt = (p) => RACES.filter((r) => r.plat && r.plat.includes(p)).length
  let title, body
  if (kind === 'o-projektu') {
    title = en ? 'About Rundar' : 'O projektu'
    body = (<>
      <p style={P}>{en ? 'Rundar is a free calendar of running races in the Czech Republic – road, trail, uphill, obstacle and kids’ races in one place, with filters by distance, place and type, a map, results and your own race calendar.' : 'Rundar je bezplatný kalendář běžeckých závodů v Česku – silnice, traily, vrchy, překážkové i dětské běhy na jednom místě. S filtry podle vzdálenosti, místa a typu, mapou, výsledky a vlastním kalendářem.'}</p>
      <p style={P}>{en ? 'We don’t organise races or take registrations. Every race links to its organiser’s website or registration system, where you sign up and find results.' : 'Závody nepořádáme ani nevybíráme přihlášky. U každého závodu vedeme na web pořadatele nebo registrační systém, kde se přihlásíš a najdeš výsledky.'}</p>
      <h2 style={H2}>{en ? 'Where the data comes from' : 'Odkud bereme data'}</h2>
      <p style={P}>{en ? 'The calendar combines public race calendars, series and registration systems. For every race we keep where the date came from and link back to the source. Runners can add a missing race themselves (from the race website or a PDF) – those races are marked “added by a runner”.' : 'Kalendář skládá veřejné termínovky, seriály a registrační systémy. U každého závodu si pamatujeme, odkud termín máme, a odkazujeme zpět na zdroj. Chybějící závod může přidat kdokoli (z webu závodu nebo PDF propozic) – takové závody jsou označené „Přidáno běžcem“.'}</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="ptab">
          <thead><tr><th>{tr('Platforma')}</th><th>{tr('Co nabízí')}</th><th>{tr('V kalendáři')}</th></tr></thead>
          <tbody>{SRC.map(([u, n, d, p]) => <tr key={p}><td><a href={u} target="_blank" rel="noopener">{tr(n)}</a></td><td>{tr(d)}</td><td>{cnt(p)}</td></tr>)}
            <tr><td>{tr('Přidáno běžci')}</td><td>{en ? 'Races added by visitors.' : 'Závody přidané návštěvníky webu.'}</td><td>{cnt('user')}</td></tr>
          </tbody>
        </table>
      </div>
      <p style={{ ...P, marginTop: 12, fontSize: 13.5, color: '#5A5F66' }}>{en ? 'Coordinates are the centre of the town, not the exact start. Travel times are estimates. Are you an operator of one of the sources and want a change, or to be removed? Write to us and we’ll sort it out quickly.' : 'Souřadnice jsou střed obce, ne přesné místo startu. Časy cesty jsou orientační. Provozujete některý ze zdrojů a chcete něco upravit nebo odebrat? Napište nám a rychle to vyřešíme.'}</p>
      <h2 style={H2}>{en ? 'Something wrong?' : 'Něco nesedí?'}</h2>
      <p style={P}>{en ? 'Every race has a “Report an error” button. When several people report the same problem, the race is flagged automatically.' : 'U každého závodu je tlačítko „Nahlásit chybu“. Když stejný problém nahlásí víc lidí, závod se automaticky označí.'}</p>
      <button className="btn" onClick={onContact}>{tr('Napsat nám')}</button>
    </>)
  } else if (kind === 'ochrana-udaju') {
    title = en ? 'Privacy policy' : 'Ochrana osobních údajů'
    body = (<>
      <p style={P}>{en ? 'We collect as little as possible. You can browse the calendar without an account and without cookies.' : 'Sbíráme co nejméně. Kalendář můžeš procházet bez účtu a bez cookies.'}</p>
      <h2 style={H2}>{en ? 'Controller' : 'Správce'}</h2>
      <p style={P}>{en ? 'Rundar is run by Jan Schulhof, a private individual. Contact: ahoj@rundar.run.' : 'Rundar provozuje Jan Schulhof jako fyzická osoba. Kontakt: ahoj@rundar.run.'}</p>
      <h2 style={H2}>{en ? 'What we process and why' : 'Co zpracováváme a proč'}</h2>
      <ul style={{ ...P, paddingLeft: 20 }}>
        <li><b>{en ? 'Account' : 'Účet'}</b> – {en ? 'e-mail, name and the races you saved, so you can log in and keep your calendar (performance of a contract). Stored with Supabase (database and login provider).' : 'e-mail, jméno a uložené závody, abys se mohl(a) přihlásit a mít svůj kalendář (plnění smlouvy). Uloženo u Supabase (databáze a přihlašování).'}</li>
        <li><b>{en ? 'Login with Google, Apple or Seznam' : 'Přihlášení přes Google, Apple nebo Seznam'}</b> – {en ? 'if you use it, the provider passes us your e-mail and name (Apple can hide your e-mail behind a relay address).' : 'pokud ho použiješ, poskytovatel nám předá tvůj e-mail a jméno (Apple umí e-mail skrýt za přesměrovací adresu).'}</li>
        <li><b>{en ? 'Added races and reports' : 'Přidané závody a hlášení'}</b> – {en ? 'what you enter; races are public. The optional contact in a report is used only to reply (legitimate interest).' : 'to, co vyplníš; závody jsou veřejné. Nepovinný kontakt v hlášení použijeme jen k odpovědi (oprávněný zájem).'}</li>
        <li><b>{en ? 'Strava' : 'Strava'}</b> – {en ? 'only if you connect it: athlete name and your runs from the last 180 days (name, date, distance, time, elevation) for the training overview, badges and confirming finished races (performance of a contract). We do not store heart rate or routes and we skip “Only you” runs. Only you can see the data; we do not sell it or pass it to AI tools. The copy is refreshed when you visit and deleted after 7 days without a refresh. Disconnect with the “Disconnect” button in My training or in Strava settings; the “Disconnect” button deletes the runs from Rundar immediately. Strava may use data about the use of its interface for its own purposes.' : 'jen když ji propojíš: jméno sportovce a běhy za posledních 180 dní (název, datum, délka, čas, převýšení) pro tréninkový přehled, odznaky a potvrzení doběhnutých závodů (plnění smlouvy). Tep ani trasu neukládáme a běhy „Jen pro mě“ vynecháváme. Údaje vidíš jen ty, neprodáváme je a nepředáváme nástrojům umělé inteligence. Kopie se obnovuje, když přijdeš, a po 7 dnech bez obnovení se maže. Propojení zrušíš tlačítkem „Odpojit“ v Můj trénink nebo v nastavení Stravy; tlačítko „Odpojit“ běhy z Rundaru hned smaže. Strava může údaje o používání svého rozhraní využít k vlastním účelům.'}</li>
        <li><b>{en ? 'Notifications' : 'Upozornění'}</b> – {en ? 'off until you turn them on in My profile (consent). We store the technical address of your browser for delivery, which is run by the browser maker (Google, Apple, Mozilla or Microsoft; the message itself is encrypted). If you also turn on new races nearby, we store the location of your town rounded to about 1 km. Turning notifications off deletes it all.' : 'vypnutá, dokud si je sám/sama nezapneš v Můj profil (souhlas). Uložíme technickou adresu tvého prohlížeče pro doručení, které zajišťuje jeho výrobce (Google, Apple, Mozilla nebo Microsoft; obsah zprávy je zašifrovaný). Když si zapneš i nové závody v okolí, uložíme polohu tvého místa zaokrouhlenou asi na 1 km. Vypnutím se to všechno smaže.'}</li>
        <li><b>{en ? 'How many people plan a race' : 'Kolik lidí se na závod chystá'}</b> – {en ? 'at a race we show only the number of people who saved it, from two people up. Nobody can see who they are.' : 'u závodu ukazujeme jen počet lidí, kteří ho mají uložený, a to až od dvou. Kdo to je, nevidí nikdo.'}</li>
        <li><b>{en ? 'Your results' : 'Vlastní výsledky'}</b> – {en ? 'time, place and note you add to a race; only you can see them (performance of a contract).' : 'čas, umístění a poznámka, které si k závodu zapíšeš; vidíš je jen ty (plnění smlouvy).'}</li>
        <li><b>{en ? 'Race PDFs' : 'Propozice v PDF'}</b> – {en ? 'an uploaded file is public with the race. If it contains your data and you do not want it published, write to us and we will remove the file.' : 'nahraný soubor je veřejný u závodu. Když v něm jsou tvoje údaje a nechceš je zveřejnit, napiš nám a soubor odstraníme.'}</li>
        <li><b>{en ? 'Organisers and e-mails' : 'Pořadatelé a e-maily'}</b> – {en ? 'the organiser’s public contact and our correspondence, so we can verify and correct race details (legitimate interest). The mailbox is run by Zoho. An AI tool (Claude by Anthropic) helps us sort messages and reports. We do not send bulk e-mails.' : 'veřejný kontakt pořadatele a naše korespondence, abychom mohli ověřit a opravit údaje o závodě (oprávněný zájem). Schránku provozuje Zoho. Zprávy a hlášení nám pomáhá třídit nástroj umělé inteligence (Claude od společnosti Anthropic). Hromadné e-maily neposíláme.'}</li>
        <li><b>{en ? 'Traffic statistics' : 'Statistiky návštěvnosti'}</b> – {en ? 'Vercel Web Analytics: anonymous, no cookies, no tracking across sites.' : 'Vercel Web Analytics: anonymní, bez cookies, bez sledování napříč weby.'}</li>
        <li><b>{en ? 'Hosting and maps' : 'Hosting a mapy'}</b> – {en ? 'the site runs on Vercel; map tiles and place suggestions load from Mapy.cz (Seznam.cz). Like any web server, they see your IP address.' : 'web běží na Vercelu, mapové podklady a našeptávač míst se načítají z Mapy.cz (Seznam.cz). Jako každý server vidí tvou IP adresu.'}</li>
        <li><b>{en ? 'Your browser' : 'Tvůj prohlížeč'}</b> – {en ? 'your town/location, language and similar settings are stored only in your browser (localStorage), not sent to us (except the rounded location if you turn on notifications about races nearby). If you report an error, we also store a random browser identifier so one person cannot report the same thing repeatedly. Location is used only after you allow it.' : 'město/poloha, jazyk a podobná nastavení se ukládají jen v tvém prohlížeči (localStorage), neposílají se nám (výjimkou je zaokrouhlená poloha, když si zapneš upozornění na závody v okolí). Při nahlášení chyby uložíme i náhodný identifikátor prohlížeče, aby jeden člověk nemohl hlásit totéž opakovaně. Poloha se zjistí jen po tvém svolení.'}</li>
      </ul>
      <h2 style={H2}>{en ? 'Where the data is' : 'Kde údaje jsou'}</h2>
      <p style={P}>{en ? 'The database is in Switzerland, which the EU recognises as providing adequate protection. Some providers (Vercel, Anthropic, Google) may also process data in the USA.' : 'Databáze je ve Švýcarsku, které EU uznává jako zemi s odpovídající ochranou. Někteří poskytovatelé (Vercel, Anthropic, Google) mohou údaje zpracovávat i v USA.'}</p>
      <h2 style={H2}>{en ? 'How long' : 'Jak dlouho'}</h2>
      <p style={P}>{en ? 'Account data until you delete the account; Strava data at most 7 days since the last refresh; reports and the log of handled e-mails at most 2 years.' : 'Údaje účtu do zrušení účtu, data ze Stravy nejdéle 7 dní od posledního obnovení, hlášení a záznamy o vyřízených e-mailech nejdéle 2 roky.'}</p>
      <h2 style={H2}>{en ? 'Your rights' : 'Tvoje práva'}</h2>
      <p style={P}>{en ? 'You can delete your account yourself in My profile (“Delete account”). You can also ask for access, correction, deletion, restriction or a portable copy of your data, object to processing, and complain to the Czech Data Protection Office (uoou.gov.cz). Write to ahoj@rundar.run – we’ll handle it within 30 days.' : 'Účet smažeš sám/sama v Můj profil tlačítkem „Smazat účet“. Můžeš také požádat o přístup k údajům, jejich opravu, smazání, omezení nebo kopii k přenesení, vznést námitku a stěžovat si u Úřadu pro ochranu osobních údajů (uoou.gov.cz). Napiš nám na ahoj@rundar.run – vyřídíme do 30 dnů.'}</p>
      <p style={{ ...P, fontSize: 13, color: '#5A5F66' }}>{en ? 'Valid from 26 December 2026.' : 'Platné od 26. 12. 2026.'}</p>
      <button className="btn" onClick={onContact}>{tr('Napsat nám')}</button>
    </>)
  } else {
    title = en ? 'Terms of use' : 'Podmínky používání'
    body = (<>
      <p style={P}>{en ? 'Rundar is free and informational. By using it you agree to these terms.' : 'Rundar je zdarma a má informativní charakter. Používáním webu s těmito podmínkami souhlasíš.'}</p>
      <h2 style={H2}>{en ? 'Race information' : 'Údaje o závodech'}</h2>
      <p style={P}>{en ? 'We gather races from public sources and from runners. Dates, distances and other details may change or be inaccurate – always check them with the organiser. We are not the organiser of any race and are not liable for its cancellation, changes or for damage caused by relying on the data.' : 'Závody přebíráme z veřejných zdrojů a od běžců. Termíny, tratě a další údaje se mohou změnit nebo být nepřesné – vždy je ověř u pořadatele. Nejsme pořadatelem žádného závodu a neodpovídáme za jeho zrušení, změny ani za škodu vzniklou spolehnutím na údaje.'}</p>
      <h2 style={H2}>{en ? 'Adding races and reports' : 'Přidávání závodů a hlášení'}</h2>
      <p style={P}>{en ? 'Add only real running races and true information. No advertising, spam or offensive content. We may edit, hide or delete any added content without notice. Races reported by several people may be hidden automatically. Upload only PDFs you are allowed to share; on a justified request we remove them.' : 'Přidávej jen skutečné běžecké závody a pravdivé údaje. Žádná reklama, spam ani urážlivý obsah. Přidaný obsah můžeme bez upozornění upravit, skrýt nebo smazat. Závody, které nahlásí víc lidí, se mohou automaticky skrýt. Nahrávej jen PDF, která smíš sdílet; na oprávněnou žádost je odstraníme.'}</p>
      <h2 style={H2}>{en ? 'Moderation and illegal content' : 'Moderace a nezákonný obsah'}</h2>
      <p style={P}>{en ? 'Visitors can add races and PDFs. We hide or remove anything that breaks these terms or the law: made-up or duplicate races, advertising, spam, offensive content, files shared without permission and personal data that should not be public.' : 'Návštěvníci mohou přidávat závody a PDF. Skryjeme nebo odstraníme, co porušuje tyto podmínky nebo zákon: vymyšlené nebo zdvojené závody, reklamu, spam, urážky, soubory sdílené bez oprávnění a osobní údaje, které veřejné být nemají.'}</p>
      <p style={P}>{en ? 'How we decide: when several people report a race as made-up, cancelled, duplicate or spam, it is automatically flagged and later hidden. Added races and reports are also checked by an AI tool, which may hide clear duplicates and made-up races. Reports of illegal content are decided by the operator.' : 'Jak rozhodujeme: když víc lidí nahlásí závod jako vymyšlený, zrušený, zdvojený nebo spam, automaticky se označí a později skryje. Přidané závody a hlášení kontroluje i nástroj umělé inteligence, který může skrýt jasné duplicity a vymyšlené závody. O hlášeních nezákonného obsahu rozhoduje provozovatel.'}</p>
      <p style={P}>{en ? 'Reporting: use “Report an error” at a race, or write to ahoj@rundar.run. Say what is wrong, why and where. If you leave an e-mail, we confirm receipt and tell you the decision.' : 'Nahlášení: tlačítko „Nahlásit chybu“ u závodu, nebo e-mail na ahoj@rundar.run. Napiš, co je špatně, proč a kde to je. Když necháš e-mail, potvrdíme přijetí a sdělíme rozhodnutí.'}</p>
      <p style={P}>{en ? 'If we hide a race you added while signed in, you will see the reason in My profile. If you disagree, write to us and we will look at it again; you can also turn to a court.' : 'Když skryjeme závod, který jsi přidal(a) přihlášený(á), důvod uvidíš v Můj profil. Pokud nesouhlasíš, napiš nám a posoudíme to znovu; můžeš se obrátit i na soud.'}</p>
      <p style={P}>{en ? 'Single point of contact for users and authorities (Digital Services Act): ahoj@rundar.run, in Czech or English.' : 'Kontaktní místo pro uživatele i úřady (nařízení o digitálních službách): ahoj@rundar.run, česky nebo anglicky.'}</p>
      <h2 style={H2}>{en ? 'Account' : 'Účet'}</h2>
      <p style={P}>{en ? 'Keep your password safe. You can delete your account at any time in My profile.' : 'Heslo si chraň. Účet můžeš kdykoli smazat v Můj profil.'}</p>
      <h2 style={H2}>{en ? 'Sources and rights' : 'Zdroje a práva'}</h2>
      <p style={P}>{en ? 'Names of races, organisers and platforms belong to their owners. We take over only factual data (date, place, distance) and always link to the source. If you hold rights to any data and want it changed or removed, contact us.' : 'Názvy závodů, pořadatelů a platforem patří jejich vlastníkům. Přebíráme jen faktické údaje (datum, místo, trať) a vždy odkazujeme na zdroj. Pokud máte k některým údajům práva a chcete je upravit nebo odebrat, napište nám.'}</p>
      <p style={{ ...P, fontSize: 13, color: '#5A5F66' }}>{en ? 'Valid from 26 December 2026.' : 'Platné od 26. 12. 2026.'}</p>
    </>)
  }
  if (typeof document !== 'undefined') document.title = title + ' | Rundar'
  return (
    <section style={BOX}>
      <Back go={go} />
      <h1 style={{ margin: '14px 0 12px', fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 30, letterSpacing: '-0.01em' }}>{title}</h1>
      {body}
    </section>
  )
}

export function RaceDetail({ r, go, children, nearby }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Back go={go} />
      {children}
      {nearby.length > 0 && <>
        <h2 style={{ ...H2, margin: '10px 0 0' }}>{tr('Další závody v okolí')}</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {nearby.map((x) => <a key={x.id} href={raceUrl(x)} onClick={(e) => { e.preventDefault(); go(raceUrl(x)) }} style={{ ...BOX, padding: '12px 16px', textDecoration: 'none', color: '#15171A', display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <span><b>{x.name}</b><br /><span style={{ fontSize: 13.5, color: '#5A5F66' }}>{x.place.split(' – ')[0]}</span></span>
            <span style={{ fontSize: 14, color: '#4A4F56', whiteSpace: 'nowrap' }}>{new Date(x.from + 'T12:00:00').toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'cs-CZ', { day: 'numeric', month: 'short' })}</span>
          </a>)}
        </div>
      </>}
    </section>
  )
}
