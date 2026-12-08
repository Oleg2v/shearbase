// Direction C stills, rendered from the live specimen so the stand-ins match it exactly:
// the hero (assembled), the exploded anatomy, and the corner at the end of each of the eight stages.
// Needs a running server: npx astro dev  (or preview)   Run: node scripts/posters-c.mjs [http://localhost:4321]
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }

const base = process.argv[2] ?? 'http://localhost:4321';
const out = 'public/specimen';
await mkdir(out, { recursive: true });

const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(`${base}/c/?3d&poster`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => typeof window.__scPoster === 'function', null, { timeout: 60000 });
const shot = async (w, h, pose) => Buffer.from((await page.evaluate(([w, h, pose]) => window.__scPoster(w, h, pose), [w, h, pose])).split(',')[1], 'base64');
const webp = (buf, file, width, q = 80) => sharp(buf).resize({ width }).webp({ quality: q, alphaQuality: 90, effort: 6 }).toFile(`${out}/${file}`).then(() => console.log(`${out}/${file}`));

const hero = await shot(960, 1600, { spin: 0, el: 0.32, explode: 0, stage: 7 });
await webp(hero, 'hero-960.webp', 960, 78);
await webp(hero, 'hero-560.webp', 560, 80);

const ex = await shot(720, 1200, { spin: -0.32, el: 0.26, explode: 1, stage: 7 });
await webp(ex, 'exploded-720.webp', 720, 80);

for (let k = 0; k < 8; k++) {
  const buf = await shot(800, 1000, { spin: 0, el: 0.36, explode: 0, stage: k });
  await webp(buf, `stage-${k + 1}.webp`, 800, 78);
}
await browser.close();
