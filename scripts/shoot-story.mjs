// Story screenshots: node scripts/shoot-story.mjs <url> <outPrefix> <width> [stages=0,1,...] [dpr=1]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const [url, out, wArg = '1440', stagesArg = '0,1,2,3,4,5,6,7,8', dprArg = '1'] = process.argv.slice(2);
const w = Number(wArg), h = w < 700 ? 844 : 900;
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(dprArg) });
const logs = [];
page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await page.goto(url, { waitUntil: 'networkidle' });
await page.mouse.wheel(0, 2);
await page.waitForTimeout(400);
await page.waitForFunction(() => document.querySelector('.story')?.classList.contains('is-live') || document.querySelector('.story')?.classList.contains('story--fail'), null, { timeout: 30000 }).catch(() => logs.push('timeout waiting for live'));
for (const s of stagesArg.split(',').map(Number)) {
  const y = await page.evaluate((st) => {
    const body = document.querySelector('.story__steps');
    const top = body.getBoundingClientRect().top + scrollY;
    return Math.round(top + st * innerHeight + 0.0 * innerHeight);
  }, s);
  await page.evaluate((yy) => window.scrollTo(0, yy), y);
  await page.waitForTimeout(300);
  await page.evaluate((yy) => window.scrollTo(0, yy), y);
  await page.waitForTimeout(1600);
  const file = `${out}-${w}-s${s}.png`;
  await page.screenshot({ path: file });
  console.log('saved', file);
}
console.log(logs.join('\n'));
await browser.close();
