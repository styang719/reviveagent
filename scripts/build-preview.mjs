// Builds a single self-contained HTML file (JS + CSS inlined, hash routing) for hosted previews.
import { build } from 'vite'
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'

process.env.VITE_ROUTER = 'hash'
await build({
  logLevel: 'warn',
  build: {
    outDir: 'preview-dist',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const dir = 'preview-dist/assets'
const files = readdirSync(dir)
const js = files.filter((f) => f.endsWith('.js')).map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n')
const css = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n')
// the stylesheet ships base64-encoded (as a data URI string) and a tiny script adds it as a <style> on load: hosted
// previews cap a page's inline code but don't count data URIs, and they block stylesheets loaded from data: links
const safeJs = js.replace(/<\/script/gi, '<\\/script')
// PREVIEW_START opens the preview on another route (e.g. /intake); PREVIEW_OUT and PREVIEW_TITLE name the file
const start = process.env.PREVIEW_START
const out = process.env.PREVIEW_OUT || 'revive-prototype.html'
const html = `<meta charset="utf-8">
<title>${process.env.PREVIEW_TITLE || 'Revive Agent Prototype'}</title>
${process.env.PREVIEW_SEARCH ? `<meta name="claude:search" content="${process.env.PREVIEW_SEARCH}">` : ''}
${start ? `<script>{const h=location.hash,s=${JSON.stringify(start)};if(!h||h==='#/')location.replace('#'+s);else if(s==='/report-b'&&/^#\\/report(\\/(renovation|land))?($|\\?)/.test(h))location.replace(h.replace('#/report','#/report-b'));else if(s==='/report'&&/^#\\/report-b/.test(h))location.replace(h.replace('#/report-b','#/report'))}</script>` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap">
<script>{const s=document.createElement('style');s.textContent=decodeURIComponent(escape(atob('data:text/css;base64,${Buffer.from(css).toString('base64')}'.slice(21))));document.head.appendChild(s)}</script>
<div id="root"></div>
<script type="module">${safeJs}</script>
`
mkdirSync('preview', { recursive: true })
writeFileSync(`preview/${out}`, html)
console.log(`preview/${out}`, (html.length / 1024).toFixed(0) + ' KB')

