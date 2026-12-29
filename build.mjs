// Builds the app into dist/. "--serve" runs the app and API locally, "--single" writes one self-contained HTML file.
import * as esbuild from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs'

const env = { ...process.env }
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/)
    if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2')
  }
}
const serve = process.argv.includes('--serve')
const single = process.argv.includes('--single')
// On Vercel, use sample data until vercel.json sends /api to the Cloudflare Worker.
const connected = !!JSON.parse(readFileSync('vercel.json', 'utf8')).rewrites?.length
const demo = env.DEMO === '1' || (!!env.VERCEL && !connected)
const studio = env.STUDIO_NAME || 'Arkon Interiors'
const options = {
  entryPoints: { app: 'src/main.jsx' },
  bundle: true,
  outdir: 'dist',
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  splitting: !single, // the map library loads only when a map is opened
  loader: { '.png': 'dataurl' },
  minify: !serve,
  sourcemap: serve,
  define: {
    'process.env.NODE_ENV': serve ? '"development"' : '"production"',
    __DEMO__: String(demo),
    __STUDIO__: JSON.stringify(studio),
  },
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const page = () => readFileSync('index.html', 'utf8').replaceAll('%STUDIO%', esc(studio))

rmSync('dist', { recursive: true, force: true })
mkdirSync('dist', { recursive: true })
if (serve) {
  const ctx = await esbuild.context(options)
  await ctx.watch()
  writeFileSync('dist/index.html', page())
  const { start } = await import('./worker/dev-server.mjs')
  await start(Number(env.PORT) || 5173)
} else {
  await esbuild.build(options)
  let html = page()
  if (single) {
    const css = readFileSync('dist/app.css', 'utf8')
    const js = readFileSync('dist/app.js', 'utf8').replaceAll('</script', '<\\/script')
    html = html
      .replace('<link rel="stylesheet" href="app.css">', () => `<style>${css}</style>`)
      .replace('<script type="module" src="app.js"></script>', () => `<script type="module">${js}</script>`)
  }
  writeFileSync('dist/index.html', html)
  await esbuild.build({ entryPoints: { worker: 'worker/index.js' }, bundle: true, outdir: 'dist-worker', format: 'esm', target: 'es2022' })
  console.log('Built dist/ (website) and dist-worker/worker.js (API)')
}
