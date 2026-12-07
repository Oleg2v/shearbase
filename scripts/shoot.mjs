// Screenshot helper: node scripts/shoot.mjs <url> <outPrefix> [widths=390,1440] [fullPage=0] [scrollY=0]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const { chromium } = pw;
const [url = 'http://localhost:4321/', out = 'shot', widthsArg = '390,1440', full = '0', scrollArg = '0', dprArg = '1'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const w of widthsArg.split(',').map(Number)) {
  const h = w < 700 ? 844 : 900;
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(dprArg) });
  const logs = [];
  page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  await page.goto(url, { waitUntil: 'networkidle' });
  for (const y of scrollArg.split(',').map(Number)) {
    if (y) { await page.mouse.wheel(0, 1); await page.evaluate((yy) => window.scrollTo(0, yy), y); }
    await page.waitForTimeout(y ? 2500 : 2600);
    const file = `${out}-${w}${y ? '-' + y : ''}.png`;
    await page.screenshot({ path: file, fullPage: full === '1' });
    console.log('saved', file);
  }
  if (logs.length) console.log(logs.join('\n'));
  await page.close();
}
await browser.close();
