// End-to-end walk through the real server + web app (Playwright). Start a fresh server first:
//   KINOR_ADMIN_EMAIL=admin@kinor.test KINOR_ADMIN_PASSWORD=reviewer-pass-123 DATABASE_PATH=/tmp/kinor-e2e.db npm start
//   node tests/e2e/server.cjs        (BASE, ADMIN_EMAIL, ADMIN_PASSWORD and OUT can be overridden)
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8787';
const OUT = process.env.OUT || require('path').resolve(__dirname, '../../test-results/e2e-server');
const fs = require('fs');
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
const log = (...a) => console.log('•', ...a);
let failures = 0;
const check = (cond, msg) => { if (cond) log('ok  ', msg); else { failures++; console.log('FAIL', msg); } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  if (process.env.DEBUG_AUTH) page.on('request', (r) => { if (r.url().includes('/api/auth/register')) console.log('register body', r.postData()); });
  const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });

  // Home
  await page.goto(BASE + '/');
  await page.waitForSelector('h1');
  check((await page.locator('h1').first().textContent()).includes('Kumzitz Book'), 'home heading');
  await page.waitForSelector('.spotlight .dgm');
  check(await page.locator('.spotlight .dgm').count() >= 1, 'featured song shows chord diagrams');
  await shot('01-home');

  // Search suggestions (a spelling the book doesn't use)
  await page.locator('.top .searchbox input').fill('neshama');
  await page.waitForSelector('.suggest button');
  check((await page.locator('.suggest').textContent()).includes('Neshoma'), 'search suggests Neshoma for "neshama"');
  await page.keyboard.press('Enter');
  await page.waitForSelector('text=Results for');
  check(await page.locator('.songs li').count() >= 2, 'search results page lists songs');

  // Progression search
  await page.goto(BASE + '/search?q=' + encodeURIComponent('Am Dm E7'));
  await page.waitForSelector('.songs li');
  check((await page.locator('.songs').textContent()).length > 0, 'progression search returns songs');

  // Song page
  await page.goto(BASE + '/song/hinei-onoichi');
  await page.waitForSelector('.sheet .sg .c');
  check(await page.locator('.chordstrip .dgm').count() >= 3, 'song page chord strip');
  check((await page.locator('.facts').textContent()).includes('Key'), 'song facts');
  check(await page.locator('.badge.unverified').count() >= 1, 'unverified status badge shown');
  check(await page.locator('.versions .chip').count() === 2, 'both versions from the book are offered');
  await shot('02-song');
  const before = await page.locator('.chordstrip').textContent();
  await page.getByRole('button', { name: 'Beginner', exact: true }).first().click();
  await page.waitForTimeout(150);
  const explain = await page.locator('.explain').first().textContent();
  log('beginner summary:', explain.slice(0, 160));
  await shot('03-song-beginner');
  // Transpose up 2
  await page.getByRole('button', { name: 'Transpose up a semitone' }).click();
  await page.getByRole('button', { name: 'Transpose up a semitone' }).click();
  await page.waitForTimeout(100);
  const keyNow = await page.locator('.fact').first().textContent();
  log('key after +2:', keyNow);
  // Capo 3 manual
  await page.locator('.capo button', { hasText: /^3$/ }).click();
  await page.waitForTimeout(100);
  check((await page.locator('.facts').textContent()).includes('Fret 3'), 'capo set to fret 3');
  check(before !== (await page.locator('.chordstrip').textContent()), 'chords changed after level/transpose/capo');
  // Chord dialog
  await page.locator('.chordstrip .dgm-btn').first().click();
  await page.waitForSelector('.dialog .voicings .voicing');
  await page.waitForTimeout(300);
  check(await page.locator('.dialog .voicing').count() >= 2, 'chord dialog shows alternative voicings');
  await shot('04-chord-dialog');
  await page.keyboard.press('Escape');
  // Reset
  await page.getByRole('button', { name: 'Original', exact: true }).first().click();
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Use automatic' }).click().catch(() => {});

  // Diagrams view
  await page.getByRole('button', { name: 'Diagrams', exact: true }).click();
  check(await page.locator('.song-grid .voicings .voicing').count() >= 3, 'diagrams view');

  // Play-along
  await page.goto(BASE + '/song/kah-echsof/play');
  await page.waitForSelector('.play .sheet');
  await shot('05-play');
  await page.getByRole('button', { name: 'Play-along settings' }).click();
  await page.waitForSelector('.play-settings');
  await shot('06-play-settings');
  await page.getByRole('button', { name: 'Play-along settings' }).click();
  await page.evaluate(() => { localStorage.setItem('kinor:prefs:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('kinor:prefs:v1') || '{}'), countIn: false })); });
  await page.reload();
  await page.waitForSelector('.play .sheet');
  const top0 = await page.locator('.play-scroll').evaluate((e) => e.scrollTop);
  await page.getByRole('button', { name: 'Start scrolling' }).click();
  await page.waitForTimeout(1500);
  const top1 = await page.locator('.play-scroll').evaluate((e) => e.scrollTop);
  check(top1 > top0, `auto-scroll moves (${top0} → ${top1})`);
  await page.keyboard.press(' ');
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(500);
  const top2 = await page.locator('.play-scroll').evaluate((e) => e.scrollTop);
  check(top2 > top1, 'pedal/PageDown pages forward');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.song-head');
  check(page.url().endsWith('/song/kah-echsof'), 'Escape closes play-along');

  // A second version from the book, with its own key
  await page.goto(BASE + '/song/dov-ber');
  await page.waitForSelector('.versions .chip');
  check((await page.locator('.facts').textContent()).includes('Cm'), 'Dov Ber book version is in Cm with capo 3');
  await page.locator('.versions .chip', { hasText: 'Higher key' }).click();
  await page.waitForTimeout(150);
  check((await page.locator('.facts').textContent()).includes('Gm'), 'higher-key version switches to Gm');
  check((await page.locator('.chordstrip').textContent()).includes('Em'), 'higher-key version shows the printed Em shapes');
  await shot('07-versions');

  // Chord dictionary, strumming, tools
  await page.goto(BASE + '/chords');
  await page.waitForSelector('.voicings .voicing');
  await page.locator('input[placeholder^="e.g. F#m7"]').fill('Bb/D');
  await page.waitForTimeout(150);
  check((await page.locator('h2').first().textContent()).includes('B♭/D'), 'chord dictionary parses slash chord');
  await shot('08-chords');
  await page.goto(BASE + '/strumming');
  await page.waitForSelector('.strokes');
  await page.getByRole('button', { name: 'Play' }).first().click();
  await page.waitForTimeout(700);
  check(await page.locator('.stroke.now').count() === 1, 'strum pattern playback highlights the current stroke');
  await page.getByRole('button', { name: 'Stop' }).first().click();
  await shot('09-strumming');
  await page.goto(BASE + '/tools');
  await page.waitForSelector('.tuner');
  await page.getByRole('button', { name: /^Start$/ }).click();
  await page.waitForTimeout(800);
  check(await page.locator('.metro-dots i.on').count() === 1, 'metronome runs');
  await page.getByRole('button', { name: /^Stop$/ }).click();
  await shot('10-tools');

  // Guitar Academy as a guest: onboard and start a chord (kept on this device)
  await page.goto(BASE + '/academy');
  await page.getByRole('button', { name: /Complete beginner/ }).click();
  await page.getByRole('button', { name: 'Build my path' }).click();
  await page.waitForSelector('text=Level & goals');
  check(await page.locator('.path').count() >= 1 || (await page.textContent('main')).includes('Level 1'), 'academy: onboarding builds a path');
  await page.goto(BASE + '/trainer/Em');
  await page.getByRole('button', { name: 'Start learning Em' }).click();
  await page.waitForSelector('text=Start drill');
  check(true, 'academy: guest can start learning a chord');
  await page.waitForTimeout(1000); // debounced save
  await shot('09-academy');

  // Song page offers "Learn this song"
  await page.goto(BASE + '/song/nachamu--shlomo-carlebach');
  await page.getByRole('link', { name: 'Learn this song' }).click();
  await page.waitForURL(/\/learn\/nachamu--shlomo-carlebach/);
  await page.waitForSelector('text=The chords').then(() => check(true, 'academy: Learn this song opens the song learner'), () => check(false, 'academy: Learn this song opens the song learner'));

  // Account: register
  await page.goto(BASE + '/account');
  await page.getByRole('button', { name: 'Create account' }).first().click();
  await page.getByLabel('Your name').fill('Dovid');
  await page.getByLabel('Email').fill('dovid@example.com');
  await page.getByLabel('Password').fill('kumzitz-2026');
  await page.locator('form button.btn.primary').click();
  await page.waitForSelector('text=Hello, Dovid');
  check(true, 'registration signs in');
  await page.waitForSelector('text=added to your account', { timeout: 5000 }).then(() => check(true, 'academy: guest practice merged into the new account'), () => check(false, 'academy: guest practice merged into the new account'));
  await page.waitForTimeout(1200);
  const acad = await page.evaluate(() => fetch('/api/academy', { credentials: 'include' }).then((r) => r.json()));
  const st = acad.academy || acad;
  check(st.profile && st.profile.level === 'complete-beginner' && st.chords && st.chords.Em, 'academy: profile and chord progress saved to the account');
  await page.reload();
  await page.goto(BASE + '/progress');
  await page.waitForSelector('text=Em');
  check(!(await page.textContent('main')).includes('Build my path'), 'academy: progress survives reload from the account');

  // Favourite + songbook from template
  await page.goto(BASE + '/song/neshoma', { waitUntil: 'networkidle' });
  await page.waitForSelector('.song-head');
  await page.getByRole('button', { name: 'Add to favourites' }).click();
  await page.waitForSelector('text=Added to favourites');
  await page.getByRole('button', { name: 'Add to songbook' }).click();
  await page.getByLabel('New songbook name').fill('Friday night');
  await page.getByRole('button', { name: 'Create and add' }).click();
  await page.waitForSelector('text=Added to Friday night');
  await page.goto(BASE + '/library', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New songbook' }).click();
  await page.locator('.dialog').getByRole('button', { name: 'Create' }).click();
  await page.waitForSelector('text=Shabbos table');
  check(true, 'songbook created from a template');
  await page.goto(BASE + '/library', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: /^Friday night/ }).click();
  await page.waitForSelector('text=Play through');
  check(await page.locator('ol.songs li').count() === 1, 'songbook holds the song added from its page');
  await shot('11-songbook');
  await page.getByRole('button', { name: 'Create share link' }).click();
  await page.waitForSelector('input[aria-label="Share link"]');
  const share = await page.locator('input[aria-label="Share link"]').inputValue();
  check(share.includes('/shared/'), 'share link created');
  await page.getByRole('button', { name: 'Play through' }).click();
  await page.waitForSelector('.play .sheet');
  check(await page.getByRole('button', { name: /Next/ }).count() >= 0, 'play through opens play-along');

  // Private song with capo shapes
  await page.goto(BASE + '/new');
  await page.getByLabel('Title *').fill('Niggun for my kids');
  await page.locator('textarea.code').fill('Verse:\nG        C        D       G\nLai lai lai, lai lai lai lai\n');
  await page.locator('select').filter({ hasText: 'No capo' }).selectOption('2');
  await page.getByText('The chords above are the shapes I play').click();
  await page.waitForTimeout(150);
  check((await page.locator('.preview').textContent()).includes('Key A'), 'editor preview converts capo shapes to concert key A');
  await shot('12-editor');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.song-head h1:has-text("Niggun for my kids")');
  check((await page.locator('.facts').textContent()).includes('Fret 2'), 'private song keeps capo 2');
  check((await page.locator('.chordstrip').textContent()).includes('G'), 'private song shows G shapes with capo');

  // Submit a new song for review
  await page.goto(BASE + '/new?type=new-song');
  await page.getByLabel('Title *').fill('A Niggun of My Own');
  await page.locator('textarea.code').fill('[Am]Lai lai [Dm]lai, my own [E7]words [Am]here');
  await page.getByText('I have the right to share these lyrics').click();
  await page.getByLabel('How do you have the right? *').fill('I wrote these words and this melody');
  await page.getByRole('button', { name: 'Send for review' }).click();
  await page.waitForSelector('text=Sent for review');
  check(true, 'submission sent');
  await page.getByRole('button', { name: 'My library' }).click();
  await page.getByRole('tab', { name: /My submissions/ }).click();
  await page.waitForSelector('text=Awaiting review');
  check(true, 'submission shows as Awaiting review');

  // Reviewer approves
  await page.goto(BASE + '/account');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForSelector('text=Sign in');
  await page.getByLabel('Email').fill(process.env.ADMIN_EMAIL || 'admin@kinor.test');
  await page.getByLabel('Password').fill(process.env.ADMIN_PASSWORD || 'reviewer-pass-123');
  await page.locator('form button.btn.primary').click();
  await page.waitForSelector('text=Hello, Admin');
  await page.goto(BASE + '/review');
  await page.waitForSelector('text=A Niggun of My Own');
  await shot('13-review');
  await page.getByRole('button', { name: 'Approve', exact: true }).first().click();
  await page.waitForSelector('text=Approved as community submitted');
  await page.goto(BASE + '/search?q=' + encodeURIComponent('Niggun of My Own'));
  await page.waitForSelector('.songs li');
  check((await page.locator('.songs').textContent()).includes('A Niggun of My Own'), 'approved song is public');

  // Mobile
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  mp.on('pageerror', (e) => errors.push(`[mobile pageerror] ${e.message}`));
  for (const [name, path] of [['20-m-home', '/'], ['21-m-song', '/song/tefila-leoni'], ['22-m-play', '/song/tefila-leoni/play'], ['23-m-browse', '/browse'], ['24-m-tools', '/tools']]) {
    await mp.goto(BASE + path);
    await mp.waitForTimeout(400);
    const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 0, `${path} has no sideways scroll on a phone (${overflow}px)`);
    await mp.screenshot({ path: `${OUT}/${name}.png` });
  }

  await mp.goto(BASE + '/song/hinei-onoichi');
  await mp.waitForSelector('.sheet');
  await mp.getByRole('button', { name: 'Beginner', exact: true }).first().click();
  await mp.locator('.toolbar .btn.narrow-only').click();
  await mp.waitForSelector('.dialog .capo');
  await mp.waitForTimeout(300);
  await mp.screenshot({ path: `${OUT}/25-m-keycapo.png` });
  check(await mp.locator('.dialog .capo-opt').count() >= 1, 'phone: key & capo dialog with capo suggestions');
  await mp.keyboard.press('Escape');
  await mp.getByRole('button', { name: 'More' }).click();
  check(await mp.locator('.menu-list button').count() >= 4, 'phone: More menu lists actions');
  await mp.screenshot({ path: `${OUT}/26-m-menu.png` });

  // Dark theme
  const d = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
  const dp = await d.newPage();
  await dp.goto(BASE + '/song/kah-echsof');
  await dp.waitForSelector('.sheet');
  await dp.screenshot({ path: `${OUT}/30-dark-song.png` });

  // Covers, artists and getting the app
  await dp.goto(BASE + '/');
  await dp.waitForSelector('.spotlight');
  check(await dp.locator('.shelf').count() >= 4, 'home shows shelves of covers');
  await dp.locator('.acard').first().click();
  await dp.waitForSelector('.artist-hero');
  check((await dp.locator('.artist-hero h1').textContent()).length > 0, 'artist card opens the artist page');
  check(await dp.locator('.cover-grid .ccard').count() >= 1, 'artist page lists songs as covers');
  await dp.goto(BASE + '/app');
  await dp.waitForSelector('text=Download the one-file app');
  const href = await dp.locator('a[download]').getAttribute('href');
  const dl = await dp.request.get(BASE + href);
  check(dl.ok() && (dl.headers()['content-disposition'] || '').includes('Kinor.html'), 'Get the app downloads Kinor.html');
  check((await dl.text()).includes('<script type="module">'), 'downloaded file is the whole app in one file');
  const man = await (await dp.request.get(BASE + '/manifest.webmanifest')).json();
  check(man.icons.some((i) => i.purpose === 'maskable') && man.display === 'standalone', 'manifest is installable');
  await dp.screenshot({ path: `${OUT}/31-dark-app.png` });

  console.log('\nConsole/page errors:', errors.length ? '\n' + errors.join('\n') : 'none');
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
  await browser.close();
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('E2E crashed:', e); console.log('errors so far:', errors); process.exit(2); });
