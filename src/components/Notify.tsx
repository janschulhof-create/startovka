// @ts-nocheck
// Upozornění – vypnutá, dokud si je člověk sám nezapne. Prohlížeč se na povolení ptá až po kliknutí.
import { useEffect, useState } from 'react'
import { tr } from '../lib/i18n'
import { supabase } from '../lib/auth'

async function call(action, extra = {}) {
  const { data, error } = await supabase.functions.invoke('push', { body: { action, ...extra } })
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m } catch { /* ignore */ } throw new Error(m) }
  if (data && data.error) throw new Error(data.error)
  return data
}
const u8 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const support = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const keys = (s) => { const j = s.toJSON(); return { endpoint: s.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth } }

/** Po odhlášení nebo smazání účtu už na tomto zařízení nic nechodí. */
export async function dropPush() {
  try { if (!support()) return; const reg = await navigator.serviceWorker.getRegistration(); const s = reg && await reg.pushManager.getSubscription(); if (s) { await call('unsubscribe', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe() } } catch { /* ignore */ }
}

function Row({ on, busy, onChange, title, sub }) {
  return <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: busy ? 'default' : 'pointer' }}>
    <input type="checkbox" role="switch" checked={on} disabled={busy} onChange={(e) => onChange(e.target.checked)} style={{ width: 20, height: 20, marginTop: 2, accentColor: '#C2410C', flexShrink: 0 }} />
    <span style={{ fontSize: 15, lineHeight: 1.45 }}><b>{title}</b><br /><span style={{ fontSize: 13.5, color: '#5A5F66' }}>{sub}</span></span>
  </label>
}

export default function Notify({ home }) {
  const [st, setSt] = useState({ on: false, near: false, ready: false })
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('')
  const ok = support()
  useEffect(() => {
    if (!ok) return
    ;(async () => {
      const reg = await navigator.serviceWorker.getRegistration(), s = reg && await reg.pushManager.getSubscription()
      if (!s) return setSt({ on: false, near: false, ready: true })
      const r = await call('status', { endpoint: s.endpoint }); setSt({ on: r.on, near: r.near, ready: true })
    })().catch(() => setSt((x) => ({ ...x, ready: true })))
  }, [])
  async function save(on, near) {
    setBusy(true); setMsg('')
    try {
      const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error(tr('Web ještě není připravený, načti stránku znovu.'))), 6000))])
      let s = await reg.pushManager.getSubscription()
      if (!on) { if (s) { await call('unsubscribe', { endpoint: s.endpoint }); await s.unsubscribe() } setSt({ on: false, near: false, ready: true }); setMsg(tr('Upozornění jsou vypnutá.')); return }
      if (await Notification.requestPermission() !== 'granted') { setMsg(tr('Upozornění jsou v prohlížeči zakázaná. Povol je pro rundar.run v nastavení stránky.')); return }
      const fresh = !st.on
      if (s && fresh) { await s.unsubscribe(); s = null }
      if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8((await call('key')).key) })
      const r = await call('subscribe', { ...keys(s), near, ...(near ? { lat: home.lat, lon: home.lon } : {}) })
      setSt({ on: true, near: r.near, ready: true })
      if (fresh) { await call('test', { endpoint: s.endpoint }); setMsg(tr('Zapnuto. Poslali jsme ti zkušební upozornění.')) } else setMsg(tr('Uloženo.'))
    } catch (e) { setMsg(e.message) } finally { setBusy(false) }
  }
  return (
    <section aria-labelledby="ntf-h" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 id="ntf-h" style={{ margin: 0, font: "700 22px 'Space Grotesk',SGFB,sans-serif" }}>{tr('Upozornění')}</h2>
      <div style={{ background: '#fff', border: '1px solid #E2E0D8', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {!ok ? <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55 }}>{isIOS() ? tr('Na iPhonu si nejdřív přidej Rundar na plochu: v Safari klepni na Sdílet a pak „Přidat na plochu“. Upozornění pak zapneš v aplikaci z plochy.') : tr('Tenhle prohlížeč upozornění nepodporuje. Zkus Chrome, Edge nebo Firefox.')}</p> : <>
          <Row on={st.on} busy={busy || !st.ready} onChange={(v) => save(v, v && st.near)} title={tr('Moje závody')} sub={tr('Týden a den před startem, změna termínu nebo času a po závodě dotaz na výsledek. Jen u závodů, které máš uložené.')} />
          <Row on={st.near} busy={busy || !st.ready || !st.on || !home || !home.lat} onChange={(v) => save(true, v)} title={tr('Nové závody do 30 km')} sub={tr('Nejvýš jednou denně, počítáno od: ') + (home ? home.short || home.name : '')} />
          <p style={{ margin: 0, fontSize: 13, color: '#5A5F66', lineHeight: 1.5 }}>{tr('Platí pro toto zařízení a kdykoli je tu vypneš. E-maily neposíláme.')}</p>
        </>}
        {msg && <p role="status" style={{ margin: 0, fontSize: 14, color: '#7C2D12' }}>{msg}</p>}
      </div>
    </section>
  )
}
