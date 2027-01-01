// @ts-nocheck
// Ruční opravy podle pořadatelů (odpovědi na ahoj@rundar.run). Mají přednost před termínovkami i noční synchronizací.
// HIDE = závod nezobrazovat, PATCH = přepsat pole, NO_DESC = nepoužít převzatý popis (neplatí).

export const HIDE = new Set([
  'cb-mikulassky-beh-upice-2026', // Maratonstav Úpice 1. 12. 2026: Mikulášský běh je jen 5. 12. (ZBL), termín 12. 12. smazat
])

export const NO_DESC = new Set([
  'cb-silvestrovsky-beh-havlovicemi-2026', // popis uvádí okruh 2 200 m – pořadatel: délka bude upravena, určitě ne 2 200 m
])

const MS = (p) => 'https://www.maratonstav.cz/zavody/' + p
export const PATCH = {
  // Malá cena Velké Verandy (pořadatel 30. 11.): start u Velké Verandy, ne v centru Chocně
  'cb-mala-cena-velke-verandy-2026': { lat: 49.99583, lon: 16.20278, start: '10:15', tracks: [[4.3, 200]], note: 'Intervalový start po 15 s.' },
  // TJ Maratonstav Úpice (1. 12.)
  'rl-zbl-mikulassky-beh': { start: '10:00', note: 'Přihlášky na místě.', web: MS('1-zbl-mikulassky-beh/42'), webOwn: true },
  'cb-silvestrovsky-beh-havlovicemi-2026': { tracks: [], note: 'Délku trati pořadatel ještě upřesní.' },
  'cb-beh-kolem-zabarny-2027': { start: '10:00', web: MS('3-zbl-beh-kolem-zabarny/44'), webOwn: true },
  'cb-beh-po-bremste-2027': { name: 'Běh Jestřebími horami', web: MS('5-zbl-beh-jestrebimi-horami/46'), webOwn: true },
  'cb-upicka-desitka-2027': { links: { reg: ['jktiming.cz', 'https://jktiming.cz/'] } },
  // Vánoční večerní běh Líbeznice (pořadatelka 30. 11.)
  'rl-vanocni-vecerni-beh-libeznice': { start: '19:00', venue: 'ZŠ Líbeznice', note: 'Registrace od 18:00 v ZŠ Líbeznice.' },
  // Winter TRAIL Halenkovice (pořadatel 30. 11.): tratě 5, 13 a 21 km
  'cb-winter-trail-2026-2027': { tracks: [[21.1, null], [13, null], [5, null]] },
  // --- Ověřeno na webech pořadatelů 3. 12. 2026 (vlna oslovení leden–únor) ---
  'rl-novorocni-pulmaraton-brno': { start: '13:00', tracks: [[21, null], [10, null]], venue: 'Brno-Pisárky, za pavilonem Anthropos', lat: 49.1905, lon: 16.5781, note: 'Elektronická registrace je uzavřená, přihlášky na místě od 12:00. Startovné dobrovolné.' },
  'sn-bezrucak': { start: '11:00', venue: 'ZŠ Akademika Heyrovského', note: 'Prezentace 8:30–10:15, přihlášky jen online (kapacita 300).' },
  'rl-poricanske-jelito': { start: '11:00', venue: 'Park před sokolovnou', lat: 50.1076847, lon: 14.9144281, note: '10 km startuje v 11:00, 5 km v 11:18, dětské závody od 8:45.', links: { reg: ['nazavody.cz', 'https://www.nazavody.cz/zavod/758-poricanske-jelito-2027/'] } },
  'rl-lipno-ice-marathon': { start: '10:30', tracks: [[42, null], [22, null], [10, null]], venue: 'Pláž kempu Jestřábí I.', lat: 48.7345584, lon: 14.097163, links: { reg: ['icemarathon.cz', 'https://www.icemarathon.cz/cs/registrace'] } },
  'rl-orlicky-maraton': { to: '2027-02-07', start: null, tracks: [[40, null], [20, null], [10, null]], venue: 'Šerlišské sedlo (start), Deštné v O. h.', lat: 50.3226, lon: 16.3833, note: 'So 6. 2.: dětské závody 10:00, 20 km 12:30, štafety 17:00. Ne 7. 2.: 40 km 10:30, 20 km 10:45, 10 km 11:00. Na Šerlichu se neparkuje – kyvadlová doprava z Deštného.', links: { reg: ['sport-base.eu', 'https://sport-base.eu/competitions/slavia-maraton-27/register'] } },
  'rl-valentynsky-beh-hradec-kralove': { start: '11:00', venue: 'Tylovo nábřeží', lat: 50.2087, lon: 15.8306, note: 'Rodinný běh 9:30, hlavní start 11:00. Prezentace 8:00–10:15.', links: { reg: ['reg-sportvisio.cz', 'https://reg-sportvisio.cz/reg/?id_zavod=1531&id_nadserie=0'] } },
  't3-panorkros-plzen-2027-02-20': { start: '11:00', lat: 49.706284, lon: 13.320177, note: 'Muži 10 km, ženy a mládež 5 km.', links: { reg: ['nazavody.cz', 'https://www.nazavody.cz/zavod/906-panorkros/'] } },

}

// Opravy zapsané do databáze (tabulka race_fixes – zapisuje je automatické zpracování pošty). Jsou novější, proto přepíší stejná pole z PATCH výše.
import DB from './fixes-db.gen.json'
for (const f of DB || []) {
  if (!f || !f.race_id) continue
  if (f.hide) HIDE.add(f.race_id)
  if (f.no_desc) NO_DESC.add(f.race_id)
  if (f.patch && Object.keys(f.patch).length) {
    const old = PATCH[f.race_id] || {}
    PATCH[f.race_id] = { ...old, ...f.patch, ...(old.links || f.patch.links ? { links: { ...(old.links || {}), ...(f.patch.links || {}) } } : {}) }
  }
}

/** Aplikuje opravy na pole závodů (na místě). Volá se po sestavení seznamu i po každém sloučení s noční synchronizací. */
export function applyFixes(races) {
  for (let i = races.length - 1; i >= 0; i--) if (HIDE.has(races[i].id)) races.splice(i, 1)
  for (const r of races) {
    const p = PATCH[r.id] || (r.feedAlias && PATCH[r.feedAlias])
    if (!p) continue
    for (const k of Object.keys(p)) r[k] = k === 'links' ? { ...(r.links || {}), ...p.links } : p[k]
    if (p.tracks) r.tracksYear = 2027
    if (typeof p.lat === 'number') r.gps = p.gps !== false // ověřené místo startu (gps: false = jen lepší střed obce)
  }
  return races
}
