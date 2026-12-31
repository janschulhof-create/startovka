// @ts-nocheck
// Stránka /navody/ – jak si zapsat vlastní výsledek a jak přidat výsledky celého závodu.
import { useEffect } from 'react'
import { getLang, tr } from '../lib/i18n'

const F = "'Space Grotesk',SGFB,sans-serif"
// [výška obrázku při šířce 900, texty česky, anglicky]
const G = [
  { id: 'muj-vysledek', img: 'vysledek', h: [210, 557, 206],
    cs: ['Zapiš si svůj výsledek', 'Vidíš ho jen ty. Potřebuješ účet, je zdarma.',
      ['Dej závodu srdíčko', 'Přihlas se a závod si ulož. Ty, co už proběhly, jsou v záložce Výsledky.'],
      ['Vyplň trať a čas', 'Po závodě se tě web sám zeptá, jak to dopadlo. S propojenou Stravou čas předvyplní.'],
      ['Najdeš ho v Můj profil', 'Výsledek kdykoli upravíš nebo smažeš.']],
    en: ['Log your own result', 'Only you can see it. You need an account, it’s free.',
      ['Tap the heart at the race', 'Log in and save the race. Past races are under Results.'],
      ['Fill in distance and time', 'After the race we ask how it went. With Strava connected the time is filled in for you.'],
      ['Find it in My profile', 'You can edit or delete the result any time.']] },
  { id: 'vysledky-zavodu', img: 'zavod', h: [277, 689, 148],
    cs: ['Přidej výsledky celého závodu', 'Pomůžeš ostatním. Stačí odkaz, zvládneš to i bez přihlášení.',
      ['Najdi doběhnutý závod', 'V záložce Výsledky ho otevři a klepni na „+ Přidat výsledky závodu“. V den závodu ho najdeš ještě v Kalendáři.'],
      ['Vlož odkaz a odešli', 'Zkopíruj adresu stránky s výsledky od časomíry nebo pořadatele.'],
      ['Výsledky mají všichni', 'Odkaz ověříme, u závodu bude obvykle do dvou dnů. Když jsi závod přidal(a) ty a jsi přihlášený(á), objeví se hned.']],
    en: ['Add the full race results', 'Help other runners. A link is enough, no login needed.',
      ['Find the finished race', 'Open it under Results and tap “+ Add race results”. On race day it is still in the Calendar.'],
      ['Paste the link and send', 'Copy the address of the results page from the timing company or organiser.'],
      ['Everyone has the results', 'We check the link; it usually appears within two days. If you added the race and are logged in, it shows at once.']] },
]

export default function Guides({ go, onResults }) {
  const en = getLang() === 'en'
  useEffect(() => { document.title = tr('Návody') + ' | Rundar'; const id = location.hash.slice(1); if (id) document.getElementById(id)?.scrollIntoView() }, [])
  return (
    <article style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <a href="/" onClick={(e) => { e.preventDefault(); go('/') }} style={{ color: '#C2410C', fontWeight: 600, textDecoration: 'none', fontSize: 15 }}>← {tr('Zpět na závody')}</a>
      <h1 style={{ margin: 0, fontFamily: F, fontSize: 32 }}>{tr('Návody')}</h1>
      <div className="guides">
        {G.map((g) => { const [t, sub, ...steps] = en ? g.en : g.cs; return (
          <section key={g.id} id={g.id} className="guide">
            <h2>{t}</h2>
            <p className="gsub">{sub}</p>
            <ol>
              {steps.map(([h, p], i) => <li key={i}><span className="gnum" aria-hidden="true">{i + 1}</span><div><h3>{h}</h3><p>{p}</p><img src={'/navody/' + g.img + '-' + (i + 1) + '.webp'} width="900" height={g.h[i]} alt="" loading={i ? 'lazy' : 'eager'} /></div></li>)}
            </ol>
          </section>) })}
      </div>
      <button className="btn" onClick={onResults} style={{ alignSelf: 'flex-start', minHeight: 46 }}>{tr('Přejít na výsledky')}</button>
    </article>
  )
}
