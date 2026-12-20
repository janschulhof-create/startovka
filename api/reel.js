// Rundar – krátké video (Reel) 1080×1920 ze snímků příspěvku v tabulce social_posts.
// Použití: /social-img/<id>/reel.mp4  (alias /api/reel?id=<id>)
//   volitelně &s=1,3,4 (které snímky a v jakém pořadí; výchozí všechny, max 7) a &d=2.6 (sekundy na snímek, 1.8–4)
// Každý snímek se vykreslí jako příběh (renderStory), dostane jemný posun obrazu a prolínání přes tmavou,
// pod video se dá tichá zvuková stopa (hudbu přidává Instagram přes Buffer – metadata.instagram.audio).
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import { renderStory } from './slide.js'

export const config = { maxDuration: 60 }

function run(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpeg.path, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d) => { err = (err + d).slice(-4000) })
    p.on('error', reject)
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg ' + code + ': ' + err.slice(-600)))))
  })
}

export default async function handler(req, res) {
  let dir = ''
  try {
    const q = req.query || {}
    const origin = (req.headers.host||'').startsWith('localhost') ? 'http://' + req.headers.host : 'https://' + (req.headers['x-forwarded-host'] || req.headers.host || 'www.rundar.run')
    let slides
    if (q.spec) slides = JSON.parse(String(q.spec))
    else {
      const SB = process.env.VITE_SUPABASE_URL, K = process.env.VITE_SUPABASE_ANON_KEY
      const r = await fetch(SB + '/rest/v1/social_posts?select=slides&id=eq.' + encodeURIComponent(String(q.id || '')), { headers: { apikey: K, Authorization: 'Bearer ' + K } })
      const rows = r.ok ? await r.json() : []
      if (!rows.length) return res.status(404).send('Nenalezeno')
      slides = rows[0].slides
    }
    let order = String(q.s || '').split(',').map((x) => parseInt(x)).filter((x) => x >= 1 && x <= slides.length)
    if (!order.length) order = slides.map((_, i) => i + 1)
    order = order.slice(0, 7)
    const D = Math.min(4, Math.max(1.8, parseFloat(String(q.d || '2.6')) || 2.6))
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'reel-'))
    // ve videu nejde kliknout na odkaz – výzva dole odkazuje na bio
    const cta = String(q.cta || 'Všechny závody: odkaz v biu')
    const imgs = await Promise.all(order.map(async (k, i) => {
      const f = path.join(dir, 's' + i + '.jpg')
      const sl = { ...slides[k - 1], storyCta: slides[k - 1].reelCta || cta, noArrow: true }
      await fs.writeFile(f, Buffer.from(await renderStory(sl, origin)))
      return f
    }))
    const args = ['-y', '-hide_banner', '-loglevel', 'error']
    imgs.forEach((f) => args.push('-loop', '1', '-framerate', '30', '-t', String(D), '-i', f))
    args.push('-f', 'lavfi', '-t', String(D * imgs.length), '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100')
    const F = 0.3
    const parts = imgs.map((_, i) => {
      // mírné přiblížení 6 % a posun střídavě nahoru/dolů, prolnutí přes tmavou na začátku a konci snímku
      const dirY = i % 2 ? '(1-t/' + D + ')' : '(t/' + D + ')'
      return `[${i}:v]scale=1146:2038,crop=1080:1920:(in_w-out_w)/2:(in_h-out_h)*${dirY},setsar=1,format=yuv420p,` +
        `fade=t=in:st=0:d=${F}:color=0x15171A,fade=t=out:st=${(D - F).toFixed(2)}:d=${F}:color=0x15171A[v${i}]`
    })
    const filter = parts.join(';') + ';' + imgs.map((_, i) => `[v${i}]`).join('') + `concat=n=${imgs.length}:v=1:a=0[v]`
    const out = path.join(dir, 'reel.mp4')
    args.push('-filter_complex', filter, '-map', '[v]', '-map', imgs.length + ':a',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-r', '30',
      '-c:a', 'aac', '-b:a', '96k', '-shortest', '-movflags', '+faststart', out)
    await run(args)
    const buf = await fs.readFile(out)
    res.setHeader('Content-Type', 'video/mp4')
    res.setHeader('Content-Length', String(buf.length))
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=604800, stale-while-revalidate=604800')
    res.status(200).send(buf)
  } catch (e) {
    res.status(500).send('Chyba: ' + (e && e.message))
  } finally {
    if (dir) fs.rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}
