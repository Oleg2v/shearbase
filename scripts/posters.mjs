// Stills and images rendered from the real 3D scene, so the static story, the OG card and the
// favicons all come from one source. Needs a running preview: npm run build && npx astro preview
// Run: node scripts/posters.mjs [http://localhost:4321] [a|b]   (b: night stills for direction B only)
import { createRequire } from 'node:module';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }

const base = process.argv[2] ?? 'http://localhost:4321';
const theme = process.argv[3] === 'b' ? 'b' : 'a';
const stillDir = theme === 'b' ? 'public/story/b' : 'public/story';
await mkdir(stillDir, { recursive: true });
await mkdir('public/og', { recursive: true });

const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(`${base}/?3d&poster`, { waitUntil: 'networkidle' });
await page.mouse.wheel(0, 2);
await page.waitForFunction(() => typeof window.__sbPoster === 'function', null, { timeout: 30000 });

const shot = (s, camS, w, h, region) =>
  page.evaluate(([s, camS, w, h, region, theme]) => window.__sbPoster(s, camS, w, h, region, theme), [s, camS, w, h, region, theme]);
const png = (url) => Buffer.from(url.split(',')[1], 'base64');
const center = { fx: 1.12, cx: 0, fy: 1.08, cy: 0.03 };

// stage-0: the site before work starts; stage-N: stage N complete, framed as it was built
for (let i = 0; i <= 8; i++) {
  const buf = png(await shot(i, i <= 5 ? 3.5 : 7.5, 1200, 900, center));
  const out = `${stillDir}/stage-${i}.webp`;
  await sharp(buf).webp({ quality: 82, effort: 6 }).toFile(out);
  console.log(out);
}

if (theme === 'b') { await browser.close(); process.exit(0); }

// OG card: finished frame on the right, wordmark and tagline on the left.
const og = png(await shot(8, 8.2, 1200, 630, { fx: 0.5, cx: 0.42, fy: 0.8, cy: -0.02 }));
const logo = await readFile('public/brand/logo-sill-ink.svg', 'utf8');
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<!doctype html><html><head><style>
  @font-face { font-family: Archivo; src: url(${base}/fonts/archivo-var.woff2) format('woff2'); font-weight: 400 720; font-stretch: 100% 125%; }
  @font-face { font-family: JBM; src: url(${base}/fonts/jetbrains-mono-500.woff2) format('woff2'); }
  html,body { margin:0; width:1200px; height:630px; background:#f1efe8; overflow:hidden; }
  .bg { position:absolute; inset:0; background:url(data:image/png;base64,${og.toString('base64')}) 0 0/1200px 630px; }
  .c { position:absolute; left:64px; top:56px; bottom:56px; width:560px; display:flex; flex-direction:column; }
  .logo svg { height:44px; width:auto; }
  h1 { font: 650 72px/0.95 Archivo; font-stretch:125%; letter-spacing:-0.02em; color:#16171a; margin:auto 0 0; }
  p { font: 500 15px/1.4 JBM; letter-spacing:.06em; text-transform:uppercase; color:#45464b; margin:22px 0 0; }
  .rule { position:absolute; left:64px; right:64px; bottom:40px; border-top:1px solid #16171a; }
</style></head><body><div class="bg"></div><div class="c"><div class="logo">${logo}</div>
<h1>Foundation to frame. One crew, one contract.</h1><p>Concrete foundations + wood framing · Los Angeles County</p></div></body></html>`);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: 'public/og/shearbase-og.png' });
await sharp('public/og/shearbase-og.png').png({ compressionLevel: 9, palette: true, quality: 90 }).toBuffer().then((b) => writeFile('public/og/shearbase-og.png', b));
console.log('public/og/shearbase-og.png');
await browser.close();

// Raster icons from the SVG mark.
await sharp('public/favicon.svg', { density: 384 }).resize(32, 32).png().toFile('public/favicon-32.png');
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#f1efe8"/>
  <g transform="translate(34 34) scale(3.5)" fill="#16171a"><path d="M5 2h22v16H5zM8 5v10h16V5z" fill-rule="evenodd"/>
  <rect x="2" y="21" width="28" height="9"/><rect x="14.5" y="9" width="3" height="13"/><rect x="15" y="22" width="2" height="5" fill="#f1efe8"/></g></svg>`;
await sharp(Buffer.from(tile)).png().toFile('public/apple-touch-icon.png');
await sharp(Buffer.from(tile.replace('viewBox="0 0 180 180"', 'viewBox="0 0 180 180" width="512" height="512"')), { density: 300 }).resize(512, 512).png().toFile('public/brand/shearbase-mark.png');
console.log('icons written');
