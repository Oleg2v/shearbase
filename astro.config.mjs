// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://shearbase.com',
  trailingSlash: 'ignore',
  compressHTML: true,
  build: {
    // All CSS is inlined: one request for first paint, no render-blocking stylesheet.
    inlineStylesheets: 'always',
    format: 'directory',
  },
  devToolbar: { enabled: false },
  vite: {
    build: {
      target: 'es2022',
      cssMinify: true,
    },
  },
});
