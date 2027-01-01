// Navigace na závod v aplikaci, kterou má člověk v telefonu nastavenou jako výchozí.
// iPhone: odkaz Apple Map otevře systém ve výchozí navigaci (iOS 18.4+ v EU, Nastavení → Aplikace → Výchozí aplikace → Navigace).
// Android: odkaz geo: otevře výchozí mapovou aplikaci, nebo nabídne výběr. Počítač: Mapy.cz.
type Spot = { lat: number; lon: number; name: string }

export const mapyUrl = (r: Spot) => 'https://mapy.com/fnc/v1/route?end=' + r.lon + ',' + r.lat
export const googleUrl = (r: Spot) => 'https://www.google.com/maps/dir/?api=1&destination=' + r.lat + ',' + r.lon
export const wazeUrl = (r: Spot) => 'https://waze.com/ul?ll=' + r.lat + ',' + r.lon + '&navigate=yes'

export function navLink(r: Spot, ua = typeof navigator === 'undefined' ? '' : navigator.userAgent, touch = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints) {
  const ll = r.lat + ',' + r.lon
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) {
    const v = ua.match(/OS (\d+)_(\d+)/)
    const old = v && (+v[1] < 18 || (+v[1] === 18 && +v[2] < 4))
    return { href: old ? 'https://maps.apple.com/?daddr=' + ll + '&dirflg=d' : 'https://maps.apple.com/directions?destination=' + ll + '&mode=driving' }
  }
  // prohlížeče uvnitř Facebooku a Instagramu odkaz geo: neumí
  if (/Android/.test(ua)) return { href: /FBAN|FBAV|FB_IAB|Instagram/.test(ua) ? googleUrl(r) : 'geo:' + ll + '?q=' + ll + '(' + encodeURIComponent(r.name.replace(/[()]/g, ' ').trim()) + ')' }
  return { href: mapyUrl(r), target: '_blank', rel: 'noopener' }
}
