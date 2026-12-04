// Před buildem: stáhne opravy (race_fixes) a popisy závodů z tabulky race_info (Supabase) → src/data/info-ids.gen.json + public/info.json
// Popis z ČAS se přiřadí i k závodu, který máme z jiného zdroje (stejné datum a název → feedAlias, viz lib/feed.ts).
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
const SB = process.env.VITE_SUPABASE_URL, SBK = process.env.VITE_SUPABASE_ANON_KEY
const get = async (q) => { const r = await fetch(SB + '/rest/v1/' + q, { headers: { apikey: SBK, Authorization: 'Bearer ' + SBK } }); return r.ok ? r.json() : [] }
const map = {}
// Opravy od pořadatelů z databáze (tabulka race_fixes) → src/data/fixes-db.gen.json, načte je src/data/fixes.ts
let dbFixes = []
if (SB && SBK) { try { dbFixes = await get('race_fixes?select=race_id,hide,no_desc,patch&limit=5000') } catch { dbFixes = [] } }
fs.writeFileSync('src/data/fixes-db.gen.json', JSON.stringify(Array.isArray(dbFixes) ? dbFixes : []))
console.log('fetch-info: oprav z databáze ' + (Array.isArray(dbFixes) ? dbFixes.length : 0))
if (SB && SBK) {
  try {
    for (const x of await get('race_info?select=race_id,descr&descr=not.is.null&limit=10000')) map[x.race_id] = x.descr
    const tmp = path.join('node_modules', '.cache', 'info.races.mjs'), tmpF = path.join('node_modules', '.cache', 'info.feed.mjs')
    fs.mkdirSync(path.dirname(tmp), { recursive: true })
    await build({ entryPoints: ['src/data/races.ts'], bundle: true, format: 'esm', platform: 'node', outfile: tmp, loader: { '.json': 'json' }, logLevel: 'silent' })
    await build({ entryPoints: ['src/lib/feed.ts'], bundle: true, format: 'esm', platform: 'node', outfile: tmpF, logLevel: 'silent' })
    globalThis.localStorage = { getItem: () => null, setItem() {} }
    globalThis.document = { documentElement: {} }
    const { RACES } = await import(path.resolve(tmp) + '?t=' + Date.now())
    const { applyFeed } = await import(path.resolve(tmpF) + '?t=' + Date.now())
    applyFeed(RACES, await get('race_feed?select=id,data&limit=5000'))
    let a = 0
    for (const r of RACES) if (r.feedAlias && map[r.feedAlias] && !map[r.id]) { map[r.id] = map[r.feedAlias]; a++ }
    const tmpX = path.join('node_modules', '.cache', 'info.fixes.mjs')
    await build({ entryPoints: ['src/data/fixes.ts'], bundle: true, format: 'esm', platform: 'node', outfile: tmpX, logLevel: 'silent' })
    const { NO_DESC } = await import(path.resolve(tmpX) + '?t=' + Date.now())
    for (const id of NO_DESC) delete map[id]
    console.log('fetch-info: přiřazeno přes alias ' + a)
  } catch (e) { console.log('fetch-info: chyba – ' + e.message) }
}
fs.writeFileSync('src/data/info-ids.gen.json', JSON.stringify(Object.keys(map)))
fs.writeFileSync('public/info.json', JSON.stringify(map))
console.log('fetch-info: popisů ' + Object.keys(map).length)
