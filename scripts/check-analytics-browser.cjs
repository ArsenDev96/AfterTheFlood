// Analytics in a real browser (Playwright Chromium, phone-sized), with no real traffic to Google:
// dist/ is served at the production address by request interception, gtag.js is replaced by a stub, and every request
// to a Google host is counted (none reaches the network). Checks the consent sheet, zero requests before a choice and after
// Decline, one gtag.js load after Allow, the production-hostname restriction, a blocked gtag.js, offline play, and, given a
// baseline dist/ (e.g. `git archive <commit> dist | tar -x -C <dir>`), that all five boards draw the same pixels as before.
//   node scripts/check-analytics-browser.cjs <playwright-dir> [baseline-dist-dir] [screenshot-dir]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const [playwrightDir, baselineDir, shots] = process.argv.slice(2);
const {chromium, devices} = require(playwrightDir);
const dist = path.resolve(__dirname, '../dist');
const PRODUCTION = 'https://aftertheflood.onrender.com/';
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json'};
const GOOGLE = /(^|\.)(google-analytics\.com|googletagmanager\.com|google\.com|doubleclick\.net|analytics\.google\.com)$/;
if (shots) fs.mkdirSync(shots, {recursive: true});

// A browser context whose `origin` serves `root`; Google hosts are counted, gtag.js stubbed (or blocked).
async function open(browser, {origin = PRODUCTION, root = dist, storage = {}, device = 'Pixel 7', gtag = 'stub', init} = {}) {
  const context = await browser.newContext({...devices[device], serviceWorkers: 'block'});
  const google = [], errors = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (GOOGLE.test(url.hostname)) {
      google.push(url.href);
      if (gtag === 'stub' && url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js')
        return route.fulfill({contentType: 'text/javascript', body: 'window.__gtagStub=(window.__gtagStub||0)+1;'});
      return route.abort();
    }
    if (url.origin + '/' !== origin) return route.abort();
    const file = path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({status: 404, body: ''});
    route.fulfill({contentType: types[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file)});
  });
  await context.addInitScript(([entries, init]) => {
    if (!sessionStorage.getItem('seeded')) {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
      sessionStorage.setItem('seeded', '1');
    }
    if (init === 'still') {
      // Deterministic still frames: no animation loop, the same random numbers every load.
      let seed = 7; Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      window.requestAnimationFrame = () => 0;
    }
  }, [storage, init ?? null]);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  return {context, page, google, errors};
}
const events = page => page.evaluate(() => (window.dataLayer ?? []).filter(entry => entry[0] === 'event').map(entry => entry[1]));
const visible = (page, selector) => page.locator(selector).isVisible();
// A real finger-style stroke across a rope's middle, at right angles to it.
async function swipeRope(page, index) {
  const [x, y, angle] = await page.evaluate(i => { const r = ropes[i], e = endpoint(r); return [(r.x + e.x) / 2, (r.y + e.y) / 2, Math.atan2(e.y - r.y, e.x - r.x)]; }, index);
  const box = await page.locator('canvas').boundingBox(), sx = box.width / 480, sy = box.height / 600;
  const nx = -Math.sin(angle) * 30, ny = Math.cos(angle) * 30;
  await page.mouse.move(box.x + (x - nx) * sx, box.y + (y - ny) * sy);
  await page.mouse.down();
  await page.mouse.move(box.x + (x + nx) * sx, box.y + (y + ny) * sy, {steps: 6});
  await page.mouse.up();
}
// The Workshop's winning route through the game's own cut controls, in real time.
async function winWorkshop(page) {
  await page.evaluate(() => { cut(0); cut(1); });
  await page.waitForTimeout(4200);
  await page.evaluate(() => { cut(3); cut(4); cut(5); });
  await page.waitForFunction(() => outcome === 'won', null, {timeout: 15000});
}

(async () => {
  const browser = await chromium.launch();
  const results = [];
  const ok = (condition, message) => { results.push((condition ? 'PASS ' : 'FAIL ') + message); };

  // 1. First visit on the production site: the question, equal answers, and nothing sent while undecided or after Decline.
  {
    const {context, page, google, errors} = await open(browser);
    await page.goto(PRODUCTION + '?utm_source=test&utm_campaign=a1&email=me%40example.com');
    await page.waitForTimeout(800);
    ok(await visible(page, '#consent-sheet'), 'first visit: the analytics question is shown');
    const [decline, allow] = await page.locator('#consent-sheet .choice').all();
    const style = locator => locator.evaluate(el => { const s = getComputedStyle(el), r = el.getBoundingClientRect();
      return JSON.stringify([Math.round(r.width), Math.round(r.height), s.fontSize, s.fontWeight, s.color, s.backgroundColor, s.borderColor]); });
    ok(await style(decline) === await style(allow), 'Allow and Decline look the same: ' + await style(allow));
    ok(await page.evaluate(() => document.activeElement?.classList.contains('sheet-panel')), 'neither answer starts focused');
    if (shots) await page.screenshot({path: path.join(shots, 'a1-consent.png')});
    await page.keyboard.press('Escape');
    ok(!await visible(page, '#consent-sheet'), 'Escape closes it without choosing');
    await swipeRope(page, 0);
    ok(await page.evaluate(() => ropes[0].cut), 'a real swipe cuts the demonstrated rope');
    await page.locator('#open-help').click(); await page.locator('#help-sheet [data-close]').click();
    ok(google.length === 0, 'undecided: zero Google requests (' + google.length + ')');
    ok(await page.evaluate(() => window.dataLayer === undefined), 'undecided: no dataLayer');
    await page.reload(); await page.waitForTimeout(800);
    ok(await visible(page, '#consent-sheet'), 'undecided: asked again on the next load');
    await page.locator('#consent-sheet [data-consent="denied"]').click();
    ok(!await visible(page, '#consent-sheet'), 'Decline closes the question');
    await winWorkshop(page);
    await page.reload(); await page.waitForTimeout(800);
    ok(!await visible(page, '#consent-sheet'), 'declined: not asked again');
    await page.evaluate(() => startLevel(0)); await winWorkshop(page);
    ok(google.length === 0, 'declined: zero Google requests across play and reloads (' + google.length + ')');
    // The choice can be changed in Help > Privacy.
    await page.locator('#open-help').click(); await page.locator('#open-privacy').click();
    ok(await visible(page, '#privacy-sheet'), 'Help > Privacy & analytics opens the notice');
    ok(/declined/.test(await page.locator('#analytics-status').textContent()), 'the notice shows the current choice');
    ok(await page.locator('#privacy-sheet [data-consent="denied"]').getAttribute('aria-pressed') === 'true', 'Decline is marked as chosen');
    if (shots) await page.screenshot({path: path.join(shots, 'a1-privacy.png')});
    await page.locator('#privacy-sheet [data-consent="granted"]').click();
    await page.waitForTimeout(300);
    ok(google.length === 1 && /gtag\/js\?id=G-LPJT7RSZWC$/.test(google[0]), 'Allow in Help: one gtag.js request ' + JSON.stringify(google));
    ok(/allowed/.test(await page.locator('#analytics-status').textContent()), 'the notice shows the new choice');
    ok(errors.length === 0, 'no errors ' + errors.join(' | '));
    await context.close();
  }

  // 2. Allow on the first visit: one gtag.js load, one page_view config with only UTM parameters, waiting events sent.
  {
    const {context, page, google, errors} = await open(browser);
    await page.goto(PRODUCTION + '?utm_source=test&utm_medium=social&utm_campaign=a%40b.com&email=me%40example.com&q=secret#x');
    await page.waitForTimeout(800);
    await page.keyboard.press('Escape');                       // undecided: dismissed, play on
    await page.locator('#open-help').click(); await page.locator('#help-sheet [data-close]').click();
    await page.mouse.click(200, 400);
    ok(google.length === 0 && await page.evaluate(() => window.dataLayer === undefined), 'before Allow: zero Google requests, nothing queued');
    await page.locator('#open-help').click(); await page.locator('#open-privacy').click();
    await page.locator('#privacy-sheet [data-consent="granted"]').click();
    await page.waitForFunction(() => window.__gtagStub === 1);
    ok(await events(page).then(sent => JSON.stringify(sent) === '["game_launch"]'), 'on Allow only the launch is recorded: nothing from before');
    ok(await page.evaluate(() => location.href) === PRODUCTION + '?utm_source=test&utm_medium=social', 'the address bar itself is cleaned: ' + await page.evaluate(() => location.href));
    await page.keyboard.press('Escape');
    await swipeRope(page, 0);
    const config = await page.evaluate(() => window.dataLayer.filter(entry => entry[0] === 'config').map(entry => entry[2]));
    ok(config.length === 1 && config[0].page_location === PRODUCTION + '?utm_source=test&utm_medium=social', 'one page_view, UTM only: ' + config[0]?.page_location);
    const sent = await events(page);
    ok(JSON.stringify(sent) === JSON.stringify(['game_launch', 'game_start', 'tutorial_complete']), 'play after Allow is recorded: ' + sent);
    await page.reload(); await page.waitForTimeout(800);
    ok(!await visible(page, '#consent-sheet'), 'allowed: not asked again');
    ok(google.length === 2 && await page.evaluate(() => window.__gtagStub === 1), 'allowed: gtag.js loads with the page');
    ok(errors.length === 0, 'no errors ' + errors.join(' | '));
    await context.close();
  }

  // 3. Not the production host: never asks, never loads, even with Allow stored.
  for (const origin of ['http://localhost:8080/', 'https://aftertheflood-preview.onrender.com/']) {
    const {context, page, google, errors} = await open(browser, {origin, storage: {'after-the-flood-analytics-consent': 'granted'}});
    await page.goto(origin); await page.waitForTimeout(800);
    ok(!await visible(page, '#consent-sheet'), origin + ': no analytics question');
    await swipeRope(page, 0); await winWorkshop(page);
    ok(google.length === 0 && await page.evaluate(() => window.dataLayer === undefined), origin + ': zero Google requests, no dataLayer');
    ok(errors.length === 0, origin + ': no errors ' + errors.join(' | '));
    await context.close();
  }

  // 4. gtag.js blocked (an ad blocker): play is unaffected and nothing throws.
  {
    const {context, page, errors} = await open(browser, {gtag: 'block', storage: {'after-the-flood-analytics-consent': 'granted'}});
    await page.goto(PRODUCTION); await page.waitForTimeout(800);
    await swipeRope(page, 0); await page.locator('#open-help').click(); await page.locator('#help-sheet [data-close]').click();
    await winWorkshop(page);
    ok(errors.filter(e => !/ERR_FAILED|Failed to load resource/.test(e)).length === 0, 'blocked gtag.js: the Workshop is won, no page errors ' + errors.join(' | '));
    await context.close();
  }

  // 5. Offline after loading, with analytics allowed during the outage: play continues, nothing throws.
  {
    const {context, page, errors} = await open(browser, {gtag: 'block'});
    await page.goto(PRODUCTION); await page.waitForTimeout(800);
    await context.setOffline(true);
    await page.locator('#consent-sheet [data-consent="granted"]').click();
    await swipeRope(page, 0); await winWorkshop(page);
    await page.waitForFunction(() => !next.hidden, null, {timeout: 20000});
    await page.locator('#next').click();
    ok(await page.evaluate(() => level.name) === 'Bakery', 'offline: the Workshop is won and Continue opens the Bakery');
    ok(errors.filter(e => !/ERR_|Failed to load resource/.test(e)).length === 0, 'offline: no page errors ' + errors.join(' | '));
    await context.close();
  }

  // 6. The five boards and the page draw the same pixels as the baseline (no analytics question: not production / declined).
  if (baselineDir) {
    const still = async (root, origin, storage) => {
      const {context, page} = await open(browser, {root, origin, init: 'still',
        storage: {'after-the-flood-first-cut': '1', 'after-the-flood-cleared': '4', ...storage}});
      await page.goto(origin);
      await page.waitForTimeout(2500);                        // every board's art is loaded
      const frames = [];
      for (let i = 0; i < 5; i++) frames.push(await page.evaluate(i => { startLevel(i); draw(); return document.querySelector('canvas').toDataURL(); }, i));
      const screenshot = await page.screenshot();
      await context.close();
      return {frames, screenshot};
    };
    const base = path.resolve(baselineDir);
    const before = await still(base, 'http://localhost:8080/', {});
    const again = await still(base, 'http://localhost:8080/', {});
    const local = await still(dist, 'http://localhost:8080/', {});
    const live = await still(dist, PRODUCTION, {'after-the-flood-analytics-consent': 'denied'});
    ok(before.frames.every((frame, i) => frame === again.frames[i]), 'control: the baseline draws identically twice');
    ok(new Set(before.frames).size === 5 && before.frames.every(frame => frame.length > 200000),
      'control: five different, fully drawn boards (' + before.frames.map(frame => Math.round(frame.length / 1000) + ' kB').join(', ') + ')');
    for (let i = 0; i < 5; i++) {
      ok(local.frames[i] === before.frames[i], 'board ' + (i + 1) + ' identical to the baseline (local)');
      ok(live.frames[i] === before.frames[i], 'board ' + (i + 1) + ' identical to the baseline (production, declined)');
    }
    ok(Buffer.compare(local.screenshot, before.screenshot) === 0, 'the whole page (Locks, phone size) is identical to the baseline');
    ok(Buffer.compare(live.screenshot, before.screenshot) === 0, 'the whole production page is identical to the baseline');
  }

  await browser.close();
  console.log(results.join('\n'));
  if (results.some(result => result.startsWith('FAIL'))) process.exit(1);
})().catch(error => { console.error(error); process.exit(1); });
