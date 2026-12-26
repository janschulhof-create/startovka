// @ts-nocheck
// Kartička „Běžím. Přidáš se?“ – obrázek se kreslí jen v prohlížeči, nikam se neposílá, dokud ho člověk sám nesdílí.
import { useEffect, useRef, useState } from 'react'
import { tr, getLang } from '../lib/i18n'
import { fmtKm } from '../data/races'

const W = 1080, H = 1350, SG = "'Space Grotesk',sans-serif", IN = 'Inter,sans-serif'
const MES = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince']
const DEN = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota']

function wrap(c, text, max, lines) {
  const w = text.split(' '), out = []; let l = ''
  for (const x of w) { if (l && c.measureText(l + ' ' + x).width > max) { out.push(l); l = x } else l = l ? l + ' ' + x : x }
  out.push(l)
  return out.length <= lines && out.every((x) => c.measureText(x).width <= max) ? out : null
}
async function draw(cv, r, km) {
  const en = getLang() === 'en', c = cv.getContext('2d')
  try { await Promise.all([document.fonts.load('700 90px "Space Grotesk"'), document.fonts.load('500 40px Inter')]) } catch { /* náhradní písmo */ }
  cv.width = W; cv.height = H
  c.fillStyle = '#15171A'; c.fillRect(0, 0, W, H)
  c.fillStyle = '#C2410C'; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, 380); c.lineTo(0, 500); c.closePath(); c.fill()
  c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'
  c.font = '700 132px ' + SG; c.fillText(en ? 'I’m running.' : 'Běžím.', 80, 205)
  c.font = '700 72px ' + SG; c.fillText(en ? 'Will you join me?' : 'Přidáš se?', 80, 305)
  let size = 104, ls = null
  while (size > 44 && !ls) { c.font = '700 ' + size + 'px ' + SG; ls = wrap(c, r.name, W - 160, 3); if (!ls) size -= 6 }
  if (!ls) ls = [r.name.slice(0, 38) + '…']
  let y = 640; for (const l of ls) { c.fillText(l, 80, y); y += size * 1.08 }
  const d = new Date(r.from + 'T12:00:00')
  c.fillStyle = '#FFD9C2'; c.font = '600 48px ' + IN; y += 34
  c.fillText(en ? d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : DEN[d.getDay()] + ' ' + d.getDate() + '. ' + MES[d.getMonth()] + ' ' + d.getFullYear(), 80, y)
  c.fillStyle = '#fff'; c.font = '500 44px ' + IN; y += 68
  let pl = r.place.split(' – ')[0] + (r.start ? ' · ' + (en ? 'start ' : 'start v ') + r.start : ''); while (c.measureText(pl).width > W - 160 && pl.length > 8) pl = pl.slice(0, -2).trimEnd() + '…'
  c.fillText(pl, 80, y)
  const chips = km ? [km] : r.tracks.slice(0, 4).map((t) => t[0]); let x = 80; y += 56
  c.font = '700 40px ' + SG
  for (const k of chips) { const t = fmtKm(k) + ' km', w = c.measureText(t).width + 52; if (x + w > W - 80) break; c.fillStyle = '#2B2E33'; c.beginPath(); c.roundRect(x, y, w, 76, 38); c.fill(); c.fillStyle = '#fff'; c.fillText(t, x + 26, y + 52); x += w + 16 }
  c.fillStyle = '#C9CCD1'; c.font = '500 36px ' + IN; c.fillText(en ? 'All running races in Czechia' : 'Všechny běžecké závody v Česku', 80, H - 130)
  c.fillStyle = '#fff'; c.font = '700 56px ' + SG; c.fillText('rundar.run', 80, H - 66)
}

export default function InviteCard({ r, km, onClose, toast }) {
  const cv = useRef(null), [src, setSrc] = useState(''), blob = useRef(null)
  const link = 'https://www.rundar.run/zavod/' + r.id + '/'
  const text = getLang() === 'en' ? 'I’m running ' + r.name + '. Will you join me?' : 'Běžím ' + r.name + '. Přidáš se?'
  useEffect(() => {
    let off = false, u = ''; const el = document.createElement('canvas'); cv.current = el
    draw(el, r, km).then(() => el.toBlob((b) => { if (off || !b) return; blob.current = b; u = URL.createObjectURL(b); setSrc(u) }, 'image/png')).catch(() => {})
    const k = (e) => { if (e.key === 'Escape') onClose() }; addEventListener('keydown', k)
    return () => { off = true; removeEventListener('keydown', k); if (u) URL.revokeObjectURL(u) }
  }, [])
  async function share() {
    const f = blob.current && new File([blob.current], 'rundar-pozvanka.png', { type: 'image/png' })
    try {
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text: text + ' ' + link })
      else if (navigator.share) await navigator.share({ text, url: link })
      else await copy()
    } catch (e) { if (e.name !== 'AbortError') copy() }
  }
  async function copy() { try { await navigator.clipboard.writeText(text + ' ' + link); toast(tr('Text s odkazem je zkopírovaný.')) } catch { toast(link) } }
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose() }} style={{ position: 'fixed', inset: 0, background: 'rgba(21,23,26,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12, zIndex: 80 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="invTitle" style={{ background: '#fff', borderRadius: 16, maxWidth: 420, width: '100%', padding: 20, display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '94vh', overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><h2 id="invTitle" style={{ margin: 0, fontFamily: "'Space Grotesk',SGFB,sans-serif", fontSize: 22 }}>{tr('Pozvat kamarády')}</h2><button className="xbtn" onClick={onClose} aria-label={tr('Zavřít')}>✕</button></div>
        <div style={{ aspectRatio: '4 / 5', maxHeight: '56vh', alignSelf: 'center', background: '#ECEAE3', borderRadius: 12, overflow: 'hidden' }}>{src && <img src={src} alt={text} style={{ width: '100%', height: '100%', display: 'block' }} />}</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" disabled={!src} onClick={share}>{tr('Sdílet')}</button>
          {src && <a className="ghost" href={src} download="rundar-pozvanka.png" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>{tr('Stáhnout obrázek')}</a>}
          <button className="ghost" onClick={copy}>{tr('Kopírovat odkaz')}</button>
        </div>
      </div>
    </div>
  )
}
