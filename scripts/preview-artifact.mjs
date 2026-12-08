// Private review copy of the built site, with relative paths so it runs from any folder
// (used for a private claude.ai preview; production is served from the domain root).
// Run after `npm run build`: node scripts/preview-artifact.mjs [b]  -> .preview/ (or .preview-b/ for direction B)
import { cp, rm, readFile, writeFile, rename } from 'node:fs/promises';
const dir = process.argv[2] === 'b' ? 'b' : '';
const out = dir ? '.preview-b' : '.preview';
await rm(out, { recursive: true, force: true });
await cp('dist', out, { recursive: true });
for (const f of ['_headers', 'robots.txt', 'sitemap.xml']) await rm(`${out}/${f}`, { force: true });
if (dir) {
  // direction B becomes the root page of its own preview
  await rename(`${out}/${dir}/index.html`, `${out}/index.html`);
  await rm(`${out}/${dir}`, { recursive: true, force: true });
  // drop what only direction A loads
  const { readdir } = await import('node:fs/promises');
  for (const f of await readdir(`${out}/story`)) if (f.endsWith('.webp')) await rm(`${out}/story/${f}`);
  for (const f of await readdir(`${out}/fonts`)) if (f.endsWith('.woff2')) await rm(`${out}/fonts/${f}`);
  for (const f of await readdir(`${out}/_astro`)) if (f.startsWith('Story.astro')) await rm(`${out}/_astro/${f}`);
  for (const d of ['brand', 'og']) await rm(`${out}/${d}`, { recursive: true, force: true });
} else {
  // drop direction B
  const { readdir } = await import('node:fs/promises');
  for (const d of ['b', 'fonts/b', 'story/b', 'brand', 'og']) await rm(`${out}/${d}`, { recursive: true, force: true });
  for (const f of await readdir(`${out}/_astro`)) if (f.startsWith('StoryB.astro')) await rm(`${out}/_astro/${f}`);
}
const SEARCH = dir
  ? 'Design direction B for Shearbase, a concrete foundation and wood framing subcontractor: a dark, stencil-type landing page in asphalt black and hi-vis lime, with a scroll-driven 3D sequence that builds a two-story house at night. Work-in-progress preview with placeholder business facts.'
  : 'Single-page website design for Shearbase, a concrete foundation and wood framing subcontractor. A drawing-set style landing page with an exploded axonometric hero and a scroll-driven 3D sequence that builds a two-story house from layout to roof sheathing. Work-in-progress preview with placeholder business facts.';
// Leading underscores are reserved by the preview host: serve the bundle from assets/.
await rename(`${out}/_astro`, `${out}/assets`);
let html = await readFile(`${out}/index.html`, 'utf8');
html = html.replace(/\/_astro\//g, '/assets/');
html = html
  .replace(/(src|href)="\/(?=[_a-z])/g, '$1="./')
  .replace(/url\((["']?)\/(fonts|story)\//g, 'url($1./$2/')
  .replace(/href="\/"/g, 'href="#top"')
  .replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">')
  .replace(/<title>([^<]*)<\/title>/, (m) => `${m}<meta name="claude:search" content="${SEARCH}">`);
await writeFile(`${out}/index.html`, html);
console.log('preview written to', out);
