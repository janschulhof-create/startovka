// @ts-nocheck
// „Jak to dopadlo?“ – po uloženém závodě se zeptá na výsledek; s propojenou Stravou čas předvyplní.
import { useEffect, useState } from 'react'
import { tr } from '../lib/i18n'
import { supabase } from '../lib/auth'
import MyResult from './MyResult'

const KEY = 'rundar.vysledek.ne'
const skipped = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }
const hms = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(Math.round(s % 60)).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x }
/** Vybere běh ze dne závodu, který délkou sedí na některou trať (±12 %). */
export function matchRun(r, acts, dist) {
  const day = (a) => String(a.start_date_local).slice(0, 10), T = dist ? [Number(dist)] : r.tracks.map((t) => t[0])
  let best = null
  for (const a of acts) {
    const d = day(a); if (d < r.from || d > (r.to || r.from)) continue
    const k = a.distance / 1000, sec = a.elapsed_time || a.moving_time; if (!k || !sec) continue
    if (!T.length) { if (!best || k > best.k) best = { k, e: 0, distance: Math.round(k * 10) / 10, time: hms(sec) }; continue }
    for (const t of T) { const e = Math.abs(k - t) / t; if (e <= 0.12 && (!best || e < best.e)) best = { k, e, distance: t, time: hms(sec) } }
  }
  return best && { distance: best.distance, time: best.time }
}

export default function ResultAsk({ user, races, saved, myRes, myDist, today, onSave }) {
  const [skip, setSkip] = useState(skipped)
  const [acts, setActs] = useState(null)
  const from = new Date(Date.parse(today + 'T12:00:00Z') - 21 * 864e5).toISOString().slice(0, 10)
  const list = races.filter((r) => saved.includes(r.id) && (r.to || r.from) < today && r.from >= from && !myRes[r.id] && !skip.includes(r.id)).sort((a, b) => b.from.localeCompare(a.from))
  const r = list[0]
  useEffect(() => {
    if (!r || acts) return
    if (!supabase || !user || user.method === 'demo') { setActs([]); return }
    supabase.from('activities').select('start_date_local,distance,moving_time,elapsed_time').gte('start_date_local', from).limit(200).then(({ data }) => setActs(data || []), () => setActs([]))
  }, [r && r.id])
  if (!r || !acts) return null
  const hit = matchRun(r, acts, myDist[r.id])
  const no = () => { const a = [...skip, r.id].slice(-200); setSkip(a); try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* ignore */ } }
  return (
    <section aria-labelledby="ask-h" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <h2 id="ask-h" style={{ margin: 0, font: "700 22px 'Space Grotesk',SGFB,sans-serif" }}>{tr('Jak to dopadlo?')} <span style={{ fontSize: 16, fontWeight: 500 }}>{r.name}, {r.from.split('-').reverse().slice(0, 2).map(Number).join('. ')}.</span></h2>
        <button className="linkbtn" onClick={no} style={{ fontSize: 13.5, color: '#5A5F66' }}>{tr('Neběžel(a) jsem')}</button>
      </div>
      <MyResult key={r.id + (hit ? hit.time : '')} r={r} startOpen initial={{ distance: (hit && hit.distance) || myDist[r.id] || undefined, time: hit ? hit.time : '' }} onSave={(v) => onSave(r.id, v)} onCancel={no} />
      {hit && <p style={{ margin: 0, fontSize: 13, color: '#5A5F66' }}>{tr('Čas je předvyplněný ze Stravy. Uprav ho podle oficiálních výsledků.')} <span style={{ color: '#FC5200', fontWeight: 600 }}>Powered by Strava</span></p>}
    </section>
  )
}
