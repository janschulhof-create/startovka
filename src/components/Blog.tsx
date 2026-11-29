// @ts-nocheck
// Blog: seznam článků (/blog/) a detail článku (/blog/:slug/)
import { useEffect } from 'react'
import { tr } from '../lib/i18n'
import { POSTS, postBySlug, fmtDate } from '../data/blog'

const SITE = 'https://www.rundar.run'
async function share(p) {
  const url = SITE + '/blog/' + p.slug + '/'
  try { if (navigator.share) { await navigator.share({ title: p.title, url }); return } } catch (e) { if (e && e.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(url); alert(tr('Odkaz zkopírován.')) } catch { window.prompt(tr('Zkopíruj odkaz:'), url) }
}

function Card({ p, go, big }) {
  const href = '/blog/' + p.slug + '/'
  return (
    <a href={href} onClick={(e) => { e.preventDefault(); go(href) }} className={big ? 'bcard big' : 'bcard'}>
      <div className="bcard-img" style={{ backgroundImage: `url("${p.cover}")` }} />
      <div className="bcard-body">
        <p className="bmeta">{fmtDate(p.date)}{p.tags?.length ? ' · ' + p.tags.join(', ') : ''}</p>
        <h2>{p.title}</h2>
        <p className="bperex">{p.perex}</p>
        <span className="bmore">{tr('Číst článek →')}</span>
      </div>
    </a>
  )
}

export function BlogList({ go }) {
  useEffect(() => { document.title = tr('Blog – tipy na běžecké závody | Rundar') }, [])
  const list = [...POSTS].sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="blog">
      <a href="/" onClick={(e) => { e.preventDefault(); go('/') }} className="bback">← {tr('Zpět na závody')}</a>
      <h1 className="btitle">{tr('Blog')}</h1>
      <p className="bsub">{tr('Tipy na závody, výběry podle regionu a sezóny a novinky z Rundaru.')}</p>
      <div className="bgrid">{list.map((p, i) => <Card key={p.slug} p={p} go={go} big={i === 0} />)}</div>
    </div>
  )
}

export function BlogPost({ slug, go }) {
  const p = postBySlug(slug)
  useEffect(() => { if (p) document.title = p.title + ' | Rundar' }, [p])
  if (!p) return <div className="blog"><p>{tr('Článek jsme nenašli.')}</p><button className="btn" onClick={() => go('/blog/')}>{tr('Všechny články')}</button></div>
  // interní odkazy v textu článku bez reloadu
  const onClick = (e) => {
    const a = e.target.closest && e.target.closest('a')
    if (!a) return
    const h = a.getAttribute('href') || ''
    if (h.startsWith('/') && !a.target) { e.preventDefault(); go(h) }
  }
  const others = POSTS.filter((x) => x.slug !== p.slug).slice(0, 2)
  return (
    <article className="blog">
      <a href="/blog/" onClick={(e) => { e.preventDefault(); go('/blog/') }} className="bback">← {tr('Všechny články')}</a>
      <p className="bmeta" style={{ marginTop: 14 }}>{fmtDate(p.date)}{p.tags?.length ? ' · ' + p.tags.join(', ') : ''}</p>
      <h1 className="btitle">{p.title}</h1>
      <p className="blead">{p.perex}</p>
      <img className="bcover" src={p.cover} alt="" />
      <div className="bbody" onClick={onClick} dangerouslySetInnerHTML={{ __html: p.html }} />
      <div className="bshare">
        <button className="act" onClick={() => share(p)}>{tr('Sdílet článek')}</button>
        <button className="act" onClick={() => go('/')} style={{ background: '#C2410C', borderColor: '#C2410C', color: '#fff' }}>{tr('Najít závod →')}</button>
      </div>
      {others.length > 0 && <><h2 className="bmore-h">{tr('Další články')}</h2><div className="bgrid">{others.map((o) => <Card key={o.slug} p={o} go={go} />)}</div></>}
    </article>
  )
}
