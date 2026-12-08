// Private review copy of one built page, with relative paths so it runs from any folder
// (used for a private claude.ai preview; production is served from the domain root).
// Run after `npm run build`: node scripts/preview-artifact.mjs [b|c]  -> .preview/ (A), .preview-b/, .preview-c/
// Only the files the page actually loads are copied: the HTML's own references, then the JS imports they pull in.
import { cp, rm, readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const dir = ['b', 'c'].includes(process.argv[2]) ? process.argv[2] : '';
const out = dir ? `.preview-${dir}` : '.preview';
const SEARCH = {
  '': 'Single-page website design for Shearbase, a concrete foundation and wood framing subcontractor. A drawing-set style landing page with an exploded axonometric hero and a scroll-driven 3D sequence that builds a two-story house from layout to roof sheathing. Work-in-progress preview with placeholder business facts.',
  b: 'Design direction B for Shearbase, a concrete foundation and wood framing subcontractor: a dark, stencil-type landing page in asphalt black and hi-vis lime, with a scroll-driven 3D sequence that builds a two-story house at night. Work-in-progress preview with placeholder business facts.',
  c: 'Design direction C for Shearbase, a concrete foundation and wood framing subcontractor: an ultramarine landing page set in an editorial serif, with a lit 3D cut-away of a building corner that comes apart into its layers as you scroll, and a gallery of the eight build stages. Work-in-progress preview with placeholder business facts.',
}[dir];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
let html = await readFile(`dist/${dir ? `${dir}/` : ''}index.html`, 'utf8');

// files referenced from the page (src, href, srcset, CSS url())
const refs = new Set();
const local = (p) => p.startsWith('/') && !p.startsWith('//') && !p.startsWith('/#') && p !== '/';
for (const m of html.matchAll(/(?:src|href)="([^"#?]+)"/g)) if (local(m[1])) refs.add(m[1].slice(1));
for (const m of html.matchAll(/srcset="([^"]+)"/g)) for (const part of m[1].split(',')) { const u = part.trim().split(/\s+/)[0]; if (local(u)) refs.add(u.slice(1)); }
for (const m of html.matchAll(/url\((["']?)(\/[^)"']+)\1\)/g)) refs.add(m[2].slice(1));
// and every module those scripts import
const queue = [...refs].filter((r) => r.endsWith('.js'));
while (queue.length) {
  const f = queue.shift();
  const js = await readFile(`dist/${f}`, 'utf8');
  for (const m of js.matchAll(/(?:from\s*|import\s*\(\s*|import\s*)["'`](\.\/[^"'`]+\.js)["'`]/g)) {
    const r = `${dirname(f)}/${m[1].slice(2)}`;
    if (!refs.has(r)) { refs.add(r); queue.push(r); }
  }
}
// Leading underscores are reserved by the preview host: serve the bundle from assets/.
const dest = (r) => r.replace(/^_astro\//, 'assets/');
for (const r of refs) {
  await mkdir(dirname(`${out}/${dest(r)}`), { recursive: true });
  await cp(`dist/${r}`, `${out}/${dest(r)}`);
}

html = html
  .replace(/\/_astro\//g, '/assets/')
  .replace(/(src|href)="\/(?=[_a-z])/g, '$1="./')
  .replace(/srcset="([^"]+)"/g, (m, v) => `srcset="${v.replace(/(^|,\s*)\//g, '$1./')}"`)
  .replace(/url\((["']?)\/(fonts|story|specimen)\//g, 'url($1./$2/')
  .replace(/href="\/"/g, 'href="#top"')
  .replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">')
  .replace(/<title>([^<]*)<\/title>/, (m) => `${m}<meta name="claude:search" content="${SEARCH}">`);
await writeFile(`${out}/index.html`, html);
console.log('preview written to', out, `(${refs.size + 1} files)`);
