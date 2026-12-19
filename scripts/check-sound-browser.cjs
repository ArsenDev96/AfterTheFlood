// Default-on sound in a real browser (Playwright Chromium): the first gesture unlocks audio and the river starts, a blocked
// unlock is retried on the next gesture, repeated or simultaneous gestures never restart or double the loops or the fade-in,
// muting is kept across reloads and stops all unlocking, and unmuting resumes without new loops. Phone-sized, touch and mouse,
// browser and installed-app (standalone) modes. A WebKit run only checks that a browser with no audio plays on gracefully.
//   node scripts/check-sound-browser.cjs <playwright-dir> [webkit-executable]
'use strict';
const fs = require('node:fs'), path = require('node:path');
const [playwrightDir, webkitExe] = process.argv.slice(2);
const {chromium, webkit, devices} = require(playwrightDir);
const dist = path.resolve(__dirname, '../dist'), ORIGIN = 'http://localhost:8080/';
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json'};
const results = [], ok = (c, m) => results.push((c ? 'PASS ' : 'FAIL ') + m);

async function open(browser, {device = 'Pixel 7', standalone = false, blockFirstResume = false} = {}) {
  const context = await browser.newContext({...devices[device], serviceWorkers: 'block'});
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin + '/' !== ORIGIN) return route.abort();
    const file = path.join(dist, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(dist) || !fs.existsSync(file)) return route.fulfill({status: 404, body: ''});
    route.fulfill({contentType: types[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file)});
  });
  await context.addInitScript(([standalone, blockFirstResume]) => {
    localStorage.setItem('after-the-flood-first-cut', '1');
    // Every context, every looping source and every start of the river's fade-in is recorded.
    const log = window.__audio = {contexts: [], loops: 0, fadeIns: 0, resumes: 0};
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(...args) { super(...args); log.contexts.push(this); if (blockFirstResume) { this.__block = 3; this.__calls = 0; const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get; Object.defineProperty(this, 'state', {get: () => this.__calls <= this.__block ? 'suspended' : real.call(this)}); } }
      // "Blocked" = the first three resume() calls (the three events of one tap) leave the context suspended.
      resume() { log.resumes++; if (this.__block > 0) { this.__calls++; if (this.__calls <= this.__block) return Promise.resolve(); } return super.resume(); }
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.loop) log.loops++; return start.apply(this, a); };
    // The river's fade-in is the only ramp up to the ambience level (0.07): one per unlock.
    const ramp = AudioParam.prototype.linearRampToValueAtTime;
    AudioParam.prototype.linearRampToValueAtTime = function (v, t) { if (Math.abs(v - 0.07) < 1e-9) log.fadeIns++; return ramp.call(this, v, t); };
    if (standalone) {
      const real = matchMedia.bind(window);
      window.matchMedia = q => /display-mode:\s*standalone/.test(q) ? {matches: true, media: q, addEventListener() {}, removeEventListener() {}} : real(q);
      Object.defineProperty(navigator, 'standalone', {value: true});
    }
  }, [standalone, blockFirstResume]);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(ORIGIN); await page.waitForTimeout(700);
  return {context, page, errors};
}
const state = page => page.evaluate(() => ({
  contexts: __audio.contexts.length, loops: __audio.loops, fadeIns: __audio.fadeIns,
  running: __audio.contexts.filter(c => c.state === 'running').length,
  pressed: document.querySelector('#sound').getAttribute('aria-pressed'), label: document.querySelector('#sound').getAttribute('aria-label'),
  saved: localStorage.getItem('after-the-flood-sound')}));
const tapBoard = async (page, touch) => {
  const box = await page.locator('canvas').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height * .62;
  if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  await page.waitForTimeout(350);
};

(async () => {
  const browser = await chromium.launch({args: ['--autoplay-policy=document-user-activation-required']});
  for (const mode of ['browser', 'installed app']) {
    const tag = '[android ' + mode + ']', standalone = mode !== 'browser';
    // 1. A new player: sound is on, nothing plays or is built until a gesture; a tap unlocks and starts the river once.
    let {context, page, errors} = await open(browser, {standalone});
    let s = await state(page);
    ok(s.pressed === 'true' && s.label === 'Sound on' && s.contexts === 0 && s.saved === null, tag + ' new player: Sound on, nothing built before a gesture ' + JSON.stringify(s));
    await tapBoard(page, true);
    s = await state(page);
    ok(s.contexts === 1 && s.running === 1 && s.loops > 0 && s.fadeIns === 1, tag + ' first tap unlocks and starts the river ' + JSON.stringify(s));
    const first = s;
    await tapBoard(page, true); await tapBoard(page, false);
    await page.keyboard.press('Space'); await page.waitForTimeout(300);
    s = await state(page);
    ok(s.contexts === 1 && s.loops === first.loops && s.fadeIns === 1, tag + ' more gestures: no new context, no doubled loops, no second fade-in');
    ok(s.pressed === 'true' && s.saved === null, tag + ' unlocking does not write a preference');
    // Simultaneous gestures (pointerup, touchend and click land together) change nothing either.
    await page.evaluate(() => { for (const t of ['pointerup', 'touchend', 'click', 'keydown']) document.dispatchEvent(new Event(t, {bubbles: true})); });
    await page.waitForTimeout(300);
    s = await state(page);
    ok(s.loops === first.loops && s.fadeIns === 1, tag + ' a burst of gestures changes nothing');
    // 2. Mute: kept, silent, and nothing unlocks it again, here or after a reload.
    await page.locator('#sound').click(); await page.waitForTimeout(600);
    s = await state(page);
    ok(s.pressed === 'false' && s.label === 'Sound off' && s.saved === 'off' && s.running === 0, tag + ' mute: saved and silent ' + JSON.stringify(s));
    await tapBoard(page, true); await tapBoard(page, false);
    s = await state(page);
    ok(s.running === 0, tag + ' muted: taps do not turn sound back on');
    await page.reload(); await page.waitForTimeout(700);
    s = await state(page);
    ok(s.pressed === 'false' && s.label === 'Sound off' && s.contexts === 0, tag + ' reload keeps it muted ' + JSON.stringify(s));
    await tapBoard(page, true);
    s = await state(page);
    ok(s.contexts === 0, tag + ' muted after reload: a tap builds no audio');
    // 3. Unmute: that tap is the gesture; no extra loops are made on a second visit's engine, then it persists.
    await page.locator('#sound').click(); await page.waitForTimeout(600);
    s = await state(page);
    ok(s.pressed === 'true' && s.saved === 'on' && s.running === 1 && s.fadeIns === 1, tag + ' unmute starts sound once ' + JSON.stringify(s));
    const loops = s.loops;
    await page.locator('#sound').click(); await page.waitForTimeout(500);
    await page.locator('#sound').click(); await page.waitForTimeout(600);
    s = await state(page);
    ok(s.running === 1 && s.loops === loops && s.contexts === 1, tag + ' mute and unmute again: the same river, no new loops (' + s.loops + ' loops, ' + s.fadeIns + ' fade-ins)');
    await page.reload(); await page.waitForTimeout(700);
    s = await state(page);
    ok(s.pressed === 'true' && s.saved === 'on' && s.contexts === 0, tag + ' reload keeps it on, and still waits for a gesture');
    await tapBoard(page, false);
    s = await state(page);
    ok(s.running === 1 && s.loops > 0, tag + ' next visit: the first tap starts the river again');
    // The sound is not the game: it plays on, and the Workshop is won with audio running.
    await page.evaluate(() => { cut(0); cut(1); });
    await page.waitForTimeout(4200);
    await page.evaluate(() => { cut(3); cut(4); cut(5); });
    await page.waitForFunction(() => outcome === 'won', null, {timeout: 15000});
    ok(errors.length === 0, tag + ' no page errors ' + errors.join(' | '));
    await context.close();
  }
  // 4. The browser refuses the first unlock (autoplay policy): the icon still shows Sound on, nothing breaks,
  //    and the next gesture succeeds, with one river and one fade-in.
  {
    const {context, page, errors} = await open(browser, {blockFirstResume: true});
    await tapBoard(page, true);
    let s = await state(page);
    ok(s.running === 0 && s.pressed === 'true', '[blocked unlock] first tap refused: still locked, icon unchanged ' + JSON.stringify(s));
    await tapBoard(page, true);
    s = await state(page);
    ok(s.running === 1 && s.contexts === 1 && s.fadeIns === 1, '[blocked unlock] the next tap unlocks it, once ' + JSON.stringify(s));
    ok(errors.length === 0, '[blocked unlock] no page errors ' + errors.join(' | '));
    await context.close();
  }
  // 5. Mute while the browser is still deciding: it must end silent.
  {
    const {context, page} = await open(browser, {blockFirstResume: true});
    await tapBoard(page, true);
    await page.locator('#sound').click(); await page.waitForTimeout(500);
    await tapBoard(page, true);
    const s = await state(page);
    ok(s.running === 0 && s.saved === 'off', '[mute while locked] stays silent and saved ' + JSON.stringify(s));
    await context.close();
  }
  // 6. A tab sent to the background and back keeps one river.
  {
    const {context, page} = await open(browser);
    await tapBoard(page, true);
    const before = await state(page);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(300);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', {value: false, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(600);
    const s = await state(page);
    ok(s.running === 1 && s.loops === before.loops && s.fadeIns === before.fadeIns, '[background] returns to the same single river ' + JSON.stringify(s));
    await context.close();
  }
  await browser.close();

  // 7. WebKit (iPhone): see the note in the header. A browser here has no audio, so the game must say so and play on.
  if (webkitExe) {
    const wk = await webkit.launch({executablePath: webkitExe});
    const context = await wk.newContext({...devices['iPhone 15'], serviceWorkers: 'block'});
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      const file = path.join(dist, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      if (url.origin + '/' !== ORIGIN || !fs.existsSync(file)) return route.abort();
      route.fulfill({contentType: types[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file)});
    });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(ORIGIN); await page.waitForTimeout(800);
    const hasAudio = await page.evaluate(() => Boolean(window.AudioContext || window.webkitAudioContext));
    const label = await page.locator('#sound').getAttribute('aria-label');
    await tapBoard(page, true);
    ok(errors.length === 0 && (hasAudio || label === 'No audio'), '[iphone webkit] ' + (hasAudio ? 'has audio' : 'no audio here: button says "' + label + '"') + ', taps cause no errors ' + errors.join(' | '));
    await wk.close();
  }
  console.log(results.join('\n'));
  if (results.some(r => r.startsWith('FAIL'))) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
