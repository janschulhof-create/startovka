// Navigace na závod. V telefonu otevíráme přímo aplikace (ne jejich weby), člověk si vybere v okně NavSheet.
type Spot = { lat: number; lon: number; name: string }

export const mapyUrl = (r: Spot) => 'https://mapy.com/fnc/v1/route?end=' + r.lon + ',' + r.lat
export const googleUrl = (r: Spot) => 'https://www.google.com/maps/dir/?api=1&destination=' + r.lat + ',' + r.lon
export const wazeUrl = (r: Spot) => 'https://waze.com/ul?ll=' + r.lat + ',' + r.lon + '&navigate=yes'

const UA = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent)
export function platform(ua = UA(), touch = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints): 'ios' | 'android' | 'web' {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'ios'
  return /Android/.test(ua) ? 'android' : 'web'
}
// Android: odkaz na konkrétní aplikaci; když není nainstalovaná, prohlížeč otevře její web
const intent = (url: string, pkg: string) => 'intent://' + url.replace('https://', '') + '#Intent;scheme=https;package=' + pkg + ';S.browser_fallback_url=' + encodeURIComponent(url) + ';end'

/** Aplikace k výběru: href otevře aplikaci, web je záložní adresa do prohlížeče. */
export function navApps(r: Spot, os = platform(), ua = UA()) {
  const ll = r.lat + ',' + r.lon
  const web = { mapy: mapyUrl(r), google: googleUrl(r), waze: wazeUrl(r) }
  if (os === 'ios') return [
    { id: 'apple', name: 'Apple Mapy', href: 'maps://?daddr=' + ll + '&dirflg=d', web: 'https://maps.apple.com/?daddr=' + ll + '&dirflg=d' },
    { id: 'google', name: 'Google Mapy', href: 'comgooglemaps://?daddr=' + ll + '&directionsmode=driving', web: web.google },
    { id: 'mapy', name: 'Mapy.cz', href: web.mapy, web: web.mapy }, // vlastní adresu aplikace Mapy.cz na iPhonu nemají, otevře ji odkaz na jejich web
    { id: 'waze', name: 'Waze', href: 'waze://?ll=' + ll + '&navigate=yes', web: web.waze },
  ]
  // prohlížeče uvnitř Facebooku a Instagramu odkazy na aplikace neumí, tam necháme webové adresy
  const app = os === 'android' && !/FBAN|FBAV|FB_IAB|Instagram/.test(ua)
  const list = [
    { id: 'mapy', name: 'Mapy.cz', href: app ? intent(web.mapy, 'cz.seznam.mapy') : web.mapy, web: web.mapy },
    { id: 'google', name: 'Google Mapy', href: app ? intent(web.google, 'com.google.android.apps.maps') : web.google, web: web.google },
    { id: 'waze', name: 'Waze', href: app ? intent(web.waze, 'com.waze') : web.waze, web: web.waze },
  ]
  if (app) list.push({ id: 'jina', name: 'Jiná aplikace v telefonu', href: 'geo:' + ll + '?q=' + ll + '(' + encodeURIComponent(r.name.replace(/[()]/g, ' ').trim()) + ')', web: web.mapy })
  return list
}
