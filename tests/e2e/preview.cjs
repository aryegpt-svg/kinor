// Walk through the single-file preview build (Playwright): npm run build:preview && node tests/e2e/preview.cjs
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const FILE = require('path').resolve(__dirname, '../../apps/web/dist-preview/index.html');
const OUT = process.env.OUT || require('path').resolve(__dirname, '../../test-results/e2e-preview');
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
let failures = 0;
const check = (cond, msg) => { if (cond) console.log('ok  ', msg); else { failures++; console.log('FAIL', msg); } };

// Serve the page itself and a host page that frames it in a sandbox (scripts only, opaque origin).
const html = fs.readFileSync(FILE);
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/host')) {
    res.setHeader('content-type', 'text/html');
    res.end('<!doctype html><body style="margin:0"><iframe id="f" sandbox="allow-scripts allow-forms allow-popups" src="/index.html" style="border:0;width:100vw;height:100vh"></iframe></body>');
    return;
  }
  res.setHeader('content-type', 'text/html');
  res.end(html);
}).listen(8099);
const BASE = 'http://localhost:8099/index.html';

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
  const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(150); };

  await page.goto(BASE);
  await page.waitForSelector('h1');
  check((await page.locator('h1').first().textContent()).includes('Kumzitz Book'), 'home renders');
  check((await page.locator('footer').textContent()).includes('device-only preview'), 'footer says device-only preview');
  check(await page.locator('link[rel=manifest]').count() === 0, 'no manifest in preview');
  await shot('01-home');

  // Search with another spelling
  await page.locator('.top .searchbox input').fill('carlebach');
  await page.waitForSelector('.suggest button');
  await page.keyboard.press('Enter');
  await page.waitForSelector('text=Results for');
  check(/^#search$/.test(await page.evaluate(() => location.hash)), 'search route is a plain #name');
  check(await page.locator('.songs li').count() >= 2, 'artist search results');

  // Song page
  await go('#song-hinei-onoichi');
  await page.waitForSelector('.sheet .sg .c');
  const before = await page.locator('.chordstrip').textContent();
  await page.getByRole('button', { name: 'Beginner', exact: true }).first().click();
  await page.getByRole('button', { name: 'Transpose up a semitone' }).click();
  await page.locator('.capo button', { hasText: /^3$/ }).click();
  await page.waitForTimeout(100);
  check((await page.locator('.facts').textContent()).includes('Fret 3'), 'capo 3 applied');
  check(before !== (await page.locator('.chordstrip').textContent()), 'chords changed after level/transpose/capo');
  await page.locator('.chordstrip .dgm-btn').first().click();
  check(await page.locator('.dialog .voicing').count() >= 2, 'chord dialog alternatives');
  await page.locator('.dialog .voicing').nth(1).click();
  await page.waitForTimeout(100);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Add to favourites' }).click();
  await page.waitForTimeout(150);
  check(await page.getByRole('button', { name: 'Remove from favourites' }).count() === 1, 'favourite saved on device');
  await page.getByRole('button', { name: 'More' }).click();
  const menu = await page.locator('.menu-list').textContent();
  check(!menu.includes('Print') && !menu.includes('Report'), 'server-only actions hidden from More menu');
  await page.keyboard.press('Escape');
  await shot('02-song');

  // Settings persist across reload (device storage)
  await page.reload();
  await page.waitForSelector('.sheet .sg .c');
  check((await page.locator('.facts').textContent()).includes('Fret 3'), 'song settings persist after reload');
  await page.getByRole('button', { name: 'Original', exact: true }).first().click();
  await page.getByRole('button', { name: 'Reset' }).click();

  // Play-along
  await go('#play-kah-echsof');
  await page.waitForSelector('.play-scroll');
  const t0 = await page.locator('.play-scroll').evaluate((e) => e.scrollTop);
  await page.getByRole('button', { name: 'Start scrolling' }).click();
  await page.waitForTimeout(4500); // the count-in comes first
  const t1 = await page.locator('.play-scroll').evaluate((e) => e.scrollTop);
  check(t1 > t0, `auto-scroll moves (${t0} → ${t1})`);
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Hands-free' }).click().catch(() => {});
  await page.waitForTimeout(100);
  check((await page.locator('.play').textContent()).includes('Voice control needs the full app'), 'voice commands explained, not offered');
  await shot('03-play');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // Tools: tuner without microphone
  await go('#tools');
  await page.waitForSelector('text=Tuner');
  check(await page.getByRole('button', { name: 'Start tuner' }).count() === 0, 'no microphone button in preview');
  check(await page.locator('.strings button').count() === 6, 'reference notes offered');
  await page.getByRole('button', { name: /^Start$/ }).click();
  await page.waitForTimeout(700);
  check(await page.locator('.metro-dots i.on').count() === 1, 'metronome runs');
  await page.getByRole('button', { name: /^Stop$/ }).click();

  // Chords and strumming
  await go('#chords');
  await page.locator('input[placeholder^="e.g. F#m7"]').fill('Bb/D');
  await page.waitForTimeout(150);
  check((await page.locator('h2').first().textContent()).includes('B♭/D'), 'chord dictionary');
  await go('#strumming');
  await page.getByRole('button', { name: 'Play' }).first().click();
  await page.waitForTimeout(600);
  check(await page.locator('.stroke.now').count() === 1, 'strum playback');
  await page.getByRole('button', { name: 'Stop' }).first().click();

  // Library: songbook from template
  await go('#library');
  await page.getByRole('button', { name: 'New songbook' }).click();
  await page.locator('.dialog').getByRole('button', { name: 'Create' }).click();
  await page.waitForSelector('h1:has-text("Shabbos table")');
  const bookHash = await page.evaluate(() => location.hash);
  check(/^#songbook-[A-Za-z0-9-]+$/.test(bookHash), 'songbook route is a plain #name');
  await go('#song-neshoma');
  await page.getByRole('button', { name: 'Add to songbook' }).click();
  await page.locator('.dialog').getByRole('button', { name: /Shabbos table/ }).click();
  await page.waitForSelector('text=Added to Shabbos table');
  await go(bookHash);
  await page.waitForSelector('ol.songs li');
  check(await page.locator('ol.songs li').count() === 1, 'song added to the songbook from its page');
  await shot('04-songbook');

  // Private song with capo shapes
  await go('#new');
  await page.locator('input').filter({ hasText: '' }).first();
  await page.getByRole('textbox', { name: 'Title *' }).fill('Preview niggun');
  await page.locator('textarea.code').fill('Verse:\nG        C        D       G\nLai lai lai, lai lai lai lai\n');
  await page.locator('select').filter({ hasText: 'No capo' }).selectOption('2');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.facts');
  check((await page.locator('.facts').textContent()).includes('Fret 2'), 'private song keeps capo 2');
  check(/^#song-my-[a-z0-9-]+$/.test(await page.evaluate(() => location.hash)), 'private song route is a plain #name');

  // Account settings: dark theme
  await go('#account');
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await page.waitForTimeout(100);
  check(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'dark theme applies');
  await go('#song-dov-ber');
  await page.waitForSelector('.sheet .sg .c');
  await shot('05-dark-song');

  // Phone
  const mp = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  mp.on('pageerror', (e) => errors.push(`[phone pageerror] ${e.message}`));
  for (const h of ['', '#song-hinei-onoichi', '#song-tefila-leoni', '#library', '#tools', '#chords', '#strumming', '#community', '#account']) {
    await mp.goto(BASE + h);
    await mp.waitForTimeout(250);
    const w = await mp.evaluate(() => document.documentElement.scrollWidth);
    check(w <= 390, `phone ${h || '#'} fits (${w}px)`);
  }

  // Sandboxed frame with an opaque origin: storage throws, the app must still work.
  const sp = await browser.newPage({ viewport: { width: 1024, height: 800 } });
  sp.on('pageerror', (e) => errors.push(`[sandbox pageerror] ${e.message}`));
  sp.on('console', (m) => { if (m.type() === 'error') errors.push(`[sandbox console] ${m.text()}`); });
  await sp.goto('http://localhost:8099/host');
  const f = sp.frameLocator('#f');
  await f.locator('h1').first().waitFor();
  await f.getByRole('link', { name: /Adam Harishon Niggun/ }).first().click();
  await f.locator('.sheet .sg .c').first().waitFor();
  await f.getByRole('button', { name: 'Add to favourites' }).click();
  await sp.waitForTimeout(150);
  check(await f.getByRole('button', { name: 'Remove from favourites' }).count() === 1, 'sandboxed: favourites work in memory');
  await f.locator('.nav-more button').click();
  await f.getByRole('menuitem', { name: 'Tuner & metronome' }).click();
  await f.locator('.strings button').first().waitFor();
  check(true, 'sandboxed: header More menu reaches the tuner at 1024px');

  console.log('\nErrors:', errors.length ? '\n' + errors.join('\n') : 'none');
  console.log(failures ? `${failures} check(s) failed` : 'All preview checks passed');
  await browser.close();
  server.close();
  process.exit(failures || errors.length ? 1 : 0);
})().catch((e) => { console.error(e); server.close(); process.exit(2); });
