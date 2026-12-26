// @ts-nocheck
import EN from './en.json'
let L = 'cs'
try { L = localStorage.getItem('startovka.lang') || ([...(navigator.languages || []), navigator.language || 'cs'].some((x) => /^(cs|sk)/i.test(x)) ? 'cs' : 'en') } catch { /* ignore */ }
if (typeof document !== 'undefined' && document.documentElement.setAttribute) { // při generování stránek (prerender) skutečný dokument není
  const de = document.documentElement
  de.lang = L
  // Českou verzi nemá co překládat prohlížeč (z iniciál „VP“ dělal „Viceprezident“ a z „závod“ „rasa“)
  de.setAttribute('translate', L === 'cs' ? 'no' : 'yes')
  // Anglická verze přeložená prohlížečem do češtiny → přepneme rovnou na naši českou
  if (L === 'en' && typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver(() => {
      if (/translated-/.test(de.className) && /^cs/i.test(de.lang)) { mo.disconnect(); setLangGlobal('cs'); location.reload() }
    })
    mo.observe(de, { attributes: true, attributeFilter: ['class', 'lang'] })
  }
}
export const getLang = () => L
export function setLangGlobal(l) { L = l; try { localStorage.setItem('startovka.lang', l) } catch { /* ignore */ } document.documentElement.lang = l }
/** Přeloží český text do angličtiny (když je zvolena EN); neznámé texty nechá česky. */
export function tr(s) { if (L !== 'en' || typeof s !== 'string') return s; return EN[s] ?? s }
