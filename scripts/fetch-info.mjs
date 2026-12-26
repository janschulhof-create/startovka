// Před buildem: stáhne opravy (race_fixes) od pořadatelů z databáze (Supabase). Popisy závodů skládáme sami, viz src/lib/describe.ts.
import fs from 'node:fs'
const SB = process.env.VITE_SUPABASE_URL, SBK = process.env.VITE_SUPABASE_ANON_KEY
const get = async (q) => { const r = await fetch(SB + '/rest/v1/' + q, { headers: { apikey: SBK, Authorization: 'Bearer ' + SBK } }); return r.ok ? r.json() : [] }
// Opravy od pořadatelů z databáze (tabulka race_fixes) → src/data/fixes-db.gen.json, načte je src/data/fixes.ts
let dbFixes = []
if (SB && SBK) { try { dbFixes = await get('race_fixes?select=race_id,hide,no_desc,patch&limit=5000') } catch { dbFixes = [] } }
fs.writeFileSync('src/data/fixes-db.gen.json', JSON.stringify(Array.isArray(dbFixes) ? dbFixes : []))
console.log('fetch-info: oprav z databáze ' + (Array.isArray(dbFixes) ? dbFixes.length : 0))
