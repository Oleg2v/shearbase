// Private review copy of the built site, with relative paths so it runs from any folder
// (used for a private claude.ai preview; production is served from the domain root).
// Run after `npm run build`: node scripts/preview-artifact.mjs  -> .preview/
import { cp, rm, readFile, writeFile, rename } from 'node:fs/promises';
const out = '.preview';
await rm(out, { recursive: true, force: true });
await cp('dist', out, { recursive: true });
for (const f of ['_headers', 'robots.txt', 'sitemap.xml']) await rm(`${out}/${f}`, { force: true });
// Leading underscores are reserved by the preview host: serve the bundle from assets/.
await rename(`${out}/_astro`, `${out}/assets`);
let html = await readFile(`${out}/index.html`, 'utf8');
html = html.replace(/\/_astro\//g, '/assets/');
html = html
  .replace(/(src|href)="\/(?=[_a-z])/g, '$1="./')
  .replace(/url\(\/(fonts|story)\//g, 'url(./$1/')
  .replace(/href="\/"/g, 'href="#top"')
  .replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">')
  .replace(/<title>([^<]*)<\/title>/, (m) => `${m}<meta name="claude:search" content="Single-page website design for Shearbase, a concrete foundation and wood framing subcontractor. A drawing-set style landing page with an exploded axonometric hero and a scroll-driven 3D sequence that builds a two-story house from layout to roof sheathing. Work-in-progress preview with placeholder business facts.">`);
await writeFile(`${out}/index.html`, html);
console.log('preview written to', out);
