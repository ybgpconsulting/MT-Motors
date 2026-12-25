// Downloads the two self-hosted variable/static font families from Google
// Fonts and rewrites the CSS to point at local woff2 files, so the site has no
// third-party font requests (better LCP, no render-blocking cross-origin hop).
// If the network is unavailable the site gracefully falls back to the system
// font stack defined in src/styles/tokens.css.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/fonts');
mkdirSync(outDir, { recursive: true });

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const families = [
  'family=Inter:wght@300..800',
  'family=Sora:wght@500;600;700',
];

const cssUrl = `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;

const res = await fetch(cssUrl, { headers: { 'User-Agent': UA } });
if (!res.ok) throw new Error(`Google Fonts responded ${res.status}`);
const css = await res.text();

let counter = 0;
const localCss = css.replace(/url\((https:\/\/[^)]+\.woff2)\)/g, (_m, url) => {
  const name = `font-${counter++}.woff2`;
  return `url(/fonts/${name})`;
});

const urls = [...css.matchAll(/url\((https:\/\/[^)]+\.woff2)\)/g)].map((m) => m[1]);
await Promise.all(
  urls.map(async (url, i) => {
    const bin = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!bin.ok) throw new Error(`font ${url} responded ${bin.status}`);
    writeFileSync(resolve(outDir, `font-${i}.woff2`), Buffer.from(await bin.arrayBuffer()));
  }),
);

// Keep only the latin + latin-ext subsets to stay light on mobile networks.
const trimmed = localCss
  .split('@font-face')
  .filter((block, i) => i === 0 || /U\+0000-00FF|U\+0100-02AF|unicode-range: U\+0000-00FF/.test(block))
  .join('@font-face');

writeFileSync(resolve(outDir, 'fonts.css'), trimmed);
console.log(`wrote public/fonts/fonts.css and ${urls.length} woff2 files`);
