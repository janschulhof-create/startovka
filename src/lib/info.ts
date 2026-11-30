// @ts-nocheck
// Popisy závodů (od pořadatelů, z detailu v termínovce ČAS). Při buildu vznikne:
//  - src/data/info-ids.gen.json – seznam závodů, které popis mají (malý, je v hlavním balíčku → místo pro text je rezervované, stránka neposkočí)
//  - public/info.json – samotné texty, načtou se až po zobrazení stránky
import { useEffect, useState } from 'react'
import IDS from '../data/info-ids.gen.json'

export const INFO_IDS = new Set(IDS)
let MAP = null, pending = null
const subs = new Set()
export function loadInfo() {
  if (MAP || pending) return pending
  pending = fetch('/info.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((m) => { MAP = m || {}; subs.forEach((f) => f()) })
  return pending
}
/** Popis závodu: undefined = ještě se načítá, null = nemáme */
export function useInfo(id) {
  const [, set] = useState(0)
  const has = INFO_IDS.has(id)
  useEffect(() => {
    if (!has || MAP) return
    const f = () => set((x) => x + 1)
    subs.add(f); loadInfo()
    return () => { subs.delete(f) }
  }, [has])
  if (!has) return null
  return MAP ? MAP[id] || null : undefined
}
