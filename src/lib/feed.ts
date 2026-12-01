// @ts-nocheck
// Sloučení „živých“ závodů z databáze (tabulka race_feed, plněná noční synchronizací) se statickým seznamem.
// - závod se stejným id: aktualizuje termín, start a chybějící tratě
// - nový závod: přidá se, pokud už ho nemáme z jiného zdroje (stejné datum + podobný název/místo)
// Používá se v aplikaci i v prerenderu (stejná logika = stejné stránky pro Google).

import { applyFixes, HIDE } from '../data/fixes'

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(beh|run|zavod|memorial|rocnik|\d+)\b/g, ' ').replace(/\s+/g, ' ').trim()
const toks = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 2))
function similar(a, b) {
  const A = toks(a), B = toks(b)
  if (!A.size || !B.size) return false
  let n = 0
  for (const x of A) if (B.has(x)) n++
  return n / Math.min(A.size, B.size) >= 0.5
}

export function feedToRace(id, d) {
  return {
    id, name: d.name, series: '', from: d.from, to: null, place: d.place, region: d.region || '', lat: d.lat, lon: d.lon,
    surface: d.surface || 'neuvedeno', tracks: (d.tracks || []).map((k) => [k, null]), tracksYear: +String(d.from).slice(0, 4), start: d.start || null,
    kids: false, flags: [], status: 'oficialni', plat: ['cb'], links: { reg: null, start: null, res: null },
    src: [['Český běh – termínovka ČAS', d.detail]], web: d.detail, webOwn: false, venue: '', fee: '',
    note: 'Převzato z oficiální termínovky ČAS – před startem ověř u pořadatele.', feed: true, organizer: d.organizer || '',
  }
}

// rows: [{id, data}] ; races: pole závodů (mění se na místě) ; vrací počet změn
export function applyFeed(races, rows) {
  let n = 0
  const byId = new Map(races.map((r) => [r.id, r]))
  for (const row of rows || []) {
    const d = row.data || {}
    if (HIDE.has(row.id)) continue
    if (!d.name || !d.from) continue // jen souřadnice ze seedování
    const old = byId.get(row.id)
    if (old) {
      if (old.from !== d.from) { old.from = d.from; old.to = null; old.note = 'Termín aktualizován podle termínovky ČAS.'; n++ }
      if (d.start && old.start !== d.start) { old.start = d.start; n++ }
      if (!old.tracks.length && d.tracks && d.tracks.length) { old.tracks = d.tracks.map((k) => [k, null]); n++ }
      if (d.organizer && !old.organizer) old.organizer = d.organizer
      continue
    }
    if (typeof d.lat !== 'number' || typeof d.lon !== 'number') continue // bez souřadnic zatím nezobrazujeme
    const dup = races.find((r) => (r.from === d.from || r.to === d.from) && (similar(r.name + ' ' + r.place, d.name + ' ' + d.place) || (similar(r.name, d.name) && Math.abs(r.lat - d.lat) < 0.15 && Math.abs(r.lon - d.lon) < 0.2)))
    if (dup) { if (!dup.feedAlias) dup.feedAlias = row.id; continue } // stejný závod z jiného zdroje – zapamatujeme si id z ČAS (kvůli popisu)
    const r = feedToRace(row.id, d)
    races.push(r); byId.set(r.id, r); n++
  }
  applyFixes(races) // ruční opravy od pořadatelů mají přednost
  return n
}
