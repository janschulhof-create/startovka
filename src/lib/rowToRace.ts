// @ts-nocheck
// Řádek z tabulky user_races → tvar závodu v aplikaci (v hlavním balíčku, formulář AddRace se načítá až po otevření)
import { tr } from './i18n'

/** Veřejná adresa nahraných propozic (úložiště „propozice“, v databázi je jen jméno souboru). */
export const pdfUrl = (f) => (f ? (import.meta.env.VITE_SUPABASE_URL || '') + '/storage/v1/object/public/propozice/' + f : '')

export function rowToRace(x) {
  const dists = (x.distances || []).map((d) => [Number(d), null])
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'přihláška' } }
  return {
    id: 'u-' + x.id, name: x.name, series: '', from: x.date_from, to: x.date_to || null, place: x.place, region: x.region,
    lat: x.lat, lon: x.lon, gps: / – /.test(x.place || ''), surface: x.surface || 'neuvedeno', tracks: dists, tracksYear: 2027, start: x.start_time || null, kids: false,
    flags: [], status: 'uzivatel', plat: ['user'], links: { reg: x.reg ? [host(x.reg), x.reg] : null, start: null, res: null, prop: x.pdf ? [tr('Propozice'), pdfUrl(x.pdf)] : null },
    src: [['Přidáno běžcem na Rundaru', x.source_url || x.web || '']], web: x.web || x.source_url || '', webOwn: !!x.web, venue: '', fee: '',
    note: (x.source_kind === 'manual' ? tr('Údaje zadal běžec') : tr('Přidáno automaticky z ') + (x.source_kind === 'pdf' ? tr('propozic') : tr('webu závodu'))) + tr(' – ověř si údaje u pořadatele.'), user: true, submitter: x.submitter || null, row: x,
  }
}
