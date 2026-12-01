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
}

/** Aplikuje opravy na pole závodů (na místě). Volá se po sestavení seznamu i po každém sloučení s noční synchronizací. */
export function applyFixes(races) {
  for (let i = races.length - 1; i >= 0; i--) if (HIDE.has(races[i].id)) races.splice(i, 1)
  for (const r of races) {
    const p = PATCH[r.id] || (r.feedAlias && PATCH[r.feedAlias])
    if (!p) continue
    for (const k of Object.keys(p)) r[k] = k === 'links' ? { ...(r.links || {}), ...p.links } : p[k]
    if (p.tracks) r.tracksYear = 2027
  }
  return races
}
