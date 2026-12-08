// Turn a Vite build into one self-contained HTML file (for hosting the device-only preview as a single page).
import { readFileSync, writeFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist-preview';
const htmlPath = join(dir, 'index.html');
let html = readFileSync(htmlPath, 'utf8');

html = html.replace(/<link rel="stylesheet"[^>]*href="\.?\/?(assets\/[^"]+\.css)"[^>]*>/g, (_m, p) => `<style>\n${readFileSync(join(dir, p), 'utf8')}\n</style>`);
const scripts = [];
html = html.replace(/<script type="module" crossorigin src="\.?\/?(assets\/[^"]+\.js)"><\/script>/g, (_m, p) => {
  scripts.push(readFileSync(join(dir, p), 'utf8').replace(/<\/script/gi, '<\\/script'));
  return '';
});
// Server-only bits (manifest) are removed; scripts go last in <body> so the first words render first.
html = html.replace(/[ \t]*<link[^>]*data-server-only[^>]*>\n?/g, '');
// A function replacement: a string would expand $' and $` sequences that occur in minified code.
const tail = `${scripts.map((s) => `<script type="module">\n${s}\n</script>`).join('\n')}\n</body>`;
html = html.replace('</body>', () => tail);
writeFileSync(htmlPath, html);

for (const f of ['assets', 'sw.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) {
  const p = join(dir, f);
  if (existsSync(p)) rmSync(p, { recursive: true, force: true });
}
console.log(`Inlined into ${htmlPath} (${(html.length / 1024).toFixed(0)} KB). Remaining:`, readdirSync(dir));
