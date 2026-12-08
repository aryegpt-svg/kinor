// Finish the website build (vite --mode pages): a manifest with relative addresses and hash links,
// so it installs from any sub-path, plus the one-file app as Kinor.html for downloading.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist-pages';
const manifestPath = join(dir, 'manifest.webmanifest');
const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
m.id = './';
m.start_url = './';
m.scope = './';
for (const i of m.icons) i.src = '.' + i.src;
m.shortcuts = (m.shortcuts ?? []).map((s) => ({ ...s, url: './#' + s.url.replace(/^\//, ''), icons: s.icons?.map((i) => ({ ...i, src: '.' + i.src })) }));
writeFileSync(manifestPath, JSON.stringify(m, null, 2));

const single = join(dir, '..', 'dist-preview', 'index.html');
if (existsSync(single)) copyFileSync(single, join(dir, 'Kinor.html'));
else console.warn('dist-preview/index.html not found: run build:preview first so the website can offer Kinor.html.');
// GitHub Pages: serve files as they are (no Jekyll processing).
writeFileSync(join(dir, '.nojekyll'), '');
console.log(`Website ready in ${dir}`);
