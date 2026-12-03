// @ts-nocheck
// Články blogu. html je důvěryhodný obsah psaný námi; odkazy /zavod/… a /blog/… se v aplikaci otevírají bez reloadu.
// Nový článek = nový objekt na začátek pole (řadí se podle data).

export const POSTS = [
  {
    slug: 'mikulasske-a-certovske-behy-2026',
    title: 'Mikulášské a čertovské běhy 2026: kde si zaběhat s čerty',
    date: '2026-11-30',
    perex: 'První prosincový víkend patří v Česku závodům v maskách. Vybrali jsme mikulášské, čertovské a adventní běhy od krátkých pětek po půlmaraton – a poradíme, jak si je užít.',
    cover: '/blog/mikulasske-behy.jpg',
    tags: ['tipy', 'prosinec'],
    html: `
<p>Sobota 5. prosince je letos jako stvořená pro závod. Je to přesně den před svátkem svatého Mikuláše, takže se po celém Česku sejdou desítky běžců v čertovských rohách, andělských křídlech i mikulášských vousech. Na Rundaru máme na první dva prosincové víkendy přes patnáct závodů, které mají Mikuláše, čerta nebo advent přímo v názvu – a řadu dalších, kde se masky prostě hodí.</p>

<h2>Proč zrovna mikulášské běhy?</h2>
<p>Je to ideální konec sezony. Žádný tlak na osobák, kratší tratě, často dětské běhy a po doběhu svařák nebo čaj. Pro spoustu lidí je to první závod vůbec – atmosféra je spíš rodinná než soutěžní a v masce nikdo neřeší, jestli běžíš 4:30 nebo 7:00 na kilometr.</p>

<h2>Sobota 5. prosince</h2>
<ul>
  <li><a href="/zavod/rl-mikulassky-vodacky-pulmaraton-hradec-kralove/"><b>Mikulášský vodácký půlmaraton</b>, Hradec Králové</a> – jubilejní 50. ročník, tratě 5, 10 a 21,1 km. Největší akce víkendu pro ty, kdo chtějí pořádně zaběhat.</li>
  <li><a href="/zavod/cb-mikulassky-beh-2026/"><b>Mikulášský běh Čimelice</b></a> (Jihočeský kraj) – trail 4,4 nebo 8,8 km, start 9:30.</li>
  <li><a href="/zavod/t3-mikulassky-beh-olomouc-2026-12-05/"><b>Mikulášský běh Olomouc</b></a> – 8,8 km terénem, start 10:15, součást Velké ceny vytrvalců Olomouckého kraje.</li>
  <li><a href="/zavod/t3-mikulassky-lesni-beh-struharov-u-mnichovic-2026-12-05/"><b>Mikulášský lesní běh</b>, Struhařov u Mnichovic</a> – 5,2 km lesem, započítává se do Poháru Ladova kraje.</li>
  <li><a href="/zavod/rl-certovska-5/"><b>Čertovská 5</b>, Unhošť</a> – krátká čertovská trať kousek od Prahy.</li>
  <li><a href="/zavod/rl-certovsky-beh/"><b>Čertovský běh</b>, Damníkov</a> (Pardubický kraj) – 4 km a dlouholetá tradice.</li>
  <li><a href="/zavod/t3-adventni-beh-pro-zdravi-hodonin-2026-12-05/"><b>Adventní běh pro zdraví</b>, Hodonín</a> – 6,4 km po silnici.</li>
  <li><a href="/zavod/rl-adventni-beh-zatec/"><b>Adventní běh Žatec</b></a> – 4 nebo 7 km.</li>
</ul>

<h2>Víkend 12.–13. prosince</h2>
<ul>
  <li><a href="/zavod/cb-zrucsky-adventni-beh-2026/"><b>Zručský adventní běh</b>, Zruč nad Sázavou</a> – start v 17:00, takže poběžíš za tmy mezi adventní výzdobou.</li>
  <li><a href="/zavod/cb-mikulassky-beh-petrkovice-2026/"><b>Mikulášský běh Petřkovice</b></a> u Starého Jičína.</li>
  <li><a href="/zavod/cb-adventni-beh-na-cyklostezce-2026/"><b>Adventní běh na cyklostezce</b>, Ústí nad Labem-Střekov</a> – 4,2 nebo 8,4 km po rovině.</li>
  <li><a href="/zavod/rl-adventni-kuneticka-devitka/"><b>Adventní Kunětická devítka</b>, Ráby</a> – 4 nebo 9 km pod Kunětickou horou.</li>
</ul>

<h2>Jak si mikulášský běh užít</h2>
<ul>
  <li><b>Maska ano, ale běhatelná.</b> Rohy na čelence a ocas na gumě vydrží, dlouhý plášť nebo kutna se zamotává do nohou. Vousy Mikuláše se po dvou kilometrech nepříjemně potí – počítej s tím.</li>
  <li><b>Obleč se na start, ne na stání.</b> V prosinci bývá ráno kolem nuly. Na rozcvičení vrstva navíc, na trať o jednu méně, než si myslíš.</li>
  <li><b>Pozor na kluzký terén.</b> Na trailových tratích (Čimelice, Olomouc, Struhařov) se hodí boty s výraznějším vzorkem.</li>
  <li><b>Vezmi děti.</b> Většina mikulášských běhů má dětské kategorie a pro malé běžce je to ten nejlepší první závod.</li>
  <li><b>Ověř si termín.</b> U menších závodů se čas startu nebo místo ještě může změnit – před cestou vždy mrkni na web pořadatele. Odkaz najdeš u každého závodu na Rundaru.</li>
</ul>

<h2>Najdi ten svůj</h2>
<p>Na <a href="/">Rundaru</a> si nastav, odkud vyrážíš, a hned uvidíš, který závod je nejblíž. Závod si můžeš uložit do svého kalendáře a po doběhnutí si k němu zapsat čas. Pokud víš o mikulášském běhu, který nám chybí, přidej ho tlačítkem <b>+ Závod</b> – pomůžeš ostatním běžcům.</p>
`,
  },
  {
    slug: 'co-je-rundar-a-proc-ho-spoustime',
    title: 'Co je Rundar a proč ho spouštíme',
    date: '2026-11-29',
    perex: 'Všechny běžecké závody v Česku na jednom místě, seřazené podle toho, jak daleko jsou od tebe. Proč jsme Rundar postavili, co umí už teď a kam chceme jít dál.',
    cover: '/blog/co-je-rundar.jpg',
    tags: ['o projektu'],
    html: `
<p>Kdo běhá závody, zná to: chceš si o víkendu zaběhat, a tak otevřeš pět různých termínovek, Facebook a weby pořadatelů, porovnáváš data, hledáš, kde to vlastně je a jestli se ještě dá přihlásit. Půl hodiny proklikávání, než najdeš něco do hodiny jízdy od domu.</p>
<p>Rundar vznikl, aby tohle zabralo deset vteřin.</p>

<h2>Co Rundar je</h2>
<p>Rundar je bezplatný kalendář běžeckých závodů v Česku. Spojuje termíny z oficiální termínovky Českého atletického svazu, ze seriálů jako RunCzech nebo Běhej lesy, z registračních systémů a dalších běžeckých termínovek – a doplňuje je o to, co v nich často chybí: vzdálenost od tebe, odkaz na přihlášku, navigaci na start a výsledky. Odkud přesně data bereme, popisujeme na stránce <a href="/o-projektu/">O projektu a zdroje dat</a>.</p>

<h2>Co umí už teď</h2>
<ul>
  <li><b>Závody podle vzdálenosti.</b> Zadáš, odkud vyrážíš (nebo použiješ polohu), a vidíš, co je do 25, 50 nebo 100 km.</li>
  <li><b>Filtry, které dávají smysl.</b> Silnice, trail, běh do vrchu, noční běh, ultra, štafety – a délka trati od pětky po maraton.</li>
  <li><b>Mapa</b> všech závodů, když chceš vidět, co se děje v okolí.</li>
  <li><b>Můj kalendář.</b> Ulož si závody, stáhni si je do Google, Apple nebo Outlook kalendáře a po doběhnutí si zapiš svůj čas a tempo.</li>
  <li><b>Výsledky.</b> Po závodě vede tlačítko rovnou na výsledky u časomíry nebo v archivu.</li>
  <li><b>Trénink.</b> Kdo chce, může propojit Stravu a uvidí svou formu, odhad výkonnosti a doporučený plán na další týden. Tuhle funkci teprve rozjíždíme.</li>
  <li><b>Přidej závod.</b> Chybí ti tu závod? Přidáš ho za minutu – a pokud něco nesedí, stačí kliknout na „Nahlásit chybu“.</li>
</ul>
<p>Rundar je zdarma, bez reklam a funguje v mobilu i na počítači. V mobilu si ho můžeš přidat na plochu jako aplikaci.</p>

<h2>Proč to děláme</h2>
<p>Protože sami běháme a chtěli jsme nástroj, který by nám šetřil čas. Česko má neuvěřitelně bohatou běžeckou scénu – stovky závodů ročně od vesnických krosů po horské ultratraily. Spousta z nich je skvělá, jen o nich málokdo ví, protože malý pořadatel nemá rozpočet na reklamu. Chceme, aby se k nim běžci dostali.</p>

<h2>Pro pořadatele</h2>
<p>Pokud pořádáš závod, zkontroluj prosím, jestli jsou u něj správné údaje – a kdyby něco nesedělo, napiš nám přes odkaz „Napsat nám“ dole na stránce. Rádi tvůj závod zvýrazníme mezi doporučenými, přidáme fotku a do budoucna nabídneme i kalendář, který si vložíš na vlastní web.</p>

<h2>Kam míříme</h2>
<p>Rundar chce být víc než kalendář – místem, kde si běžec najde závod, naplánuje přípravu, zapíše výsledek a podívá se, co běhají ostatní. Postupně přidáme připomínky uzávěrek přihlášek, týdenní tipy na závody v tvém okolí, další jazyky a závody i za hranicemi.</p>
<p>Budeme rádi za každou zpětnou vazbu. A hlavně – <a href="/">najdi si svůj další závod</a>.</p>
`,
  },
]

export const postBySlug = (s) => POSTS.find((p) => p.slug === s)
// články z databáze (automatické publikování) – převede řádek blog_posts na tvar POSTS a přidá/aktualizuje
export function rowToPost(r) {
  return { slug: r.slug, title: r.title, date: String(r.date).slice(0, 10), perex: r.perex, html: r.html, tags: r.tags || [], cover: r.cover_slide ? '/social-img/' + r.cover_slide + '/cover.jpg' : '/og.png', db: true }
}
export function mergePosts(rows) {
  let n = 0
  for (const r of rows || []) { const p = rowToPost(r); const i = POSTS.findIndex((x) => x.slug === p.slug); if (i >= 0) POSTS[i] = p; else POSTS.push(p); n++ }
  return n
}
export const MONTHS = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince']
export const fmtDate = (iso) => { const d = new Date(iso + 'T12:00:00'); return d.getDate() + '. ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() }
