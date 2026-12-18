// Records one genuine Sluice playthrough at 390x844 with the game's own audio: a release while the gate is
// shut (a loss at the closed gate), Try again, then a timed release that passes the opening gate and the
// whole restoration up to the card. The ropes are cut by a real mouse stroke across both of them (as a player
// lets the raft go); nothing is docked, positioned or timed by script except waiting for the gate clock first.
//   node scripts/capture-sluice.cjs <playwright-dir> <ffmpeg-with-x264-aac> <out.mp4> [review-dir]
// Needs the local server (node scripts/serve.cjs --port 8099). Video: DevTools screencast frames at the
// viewport's size times DPR (default 1: 390x844; headless software rendering at DPR 2 drops below the frame
// rate the game clock needs); audio: tapped from the game's AudioContext (MediaRecorder); muxed afterwards.
// Screenshots (failure, raft passing through, keeper crossing, restored scene, card) go to review-dir if given.
const [playwrightDir, ffmpeg, out, review] = process.argv.slice(2);
const {chromium} = require(playwrightDir);
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sluice-'));
if (review) fs.mkdirSync(review, {recursive: true});
(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ['--autoplay-policy=no-user-gesture-required']});
  const dpr = +(process.env.DPR || 1);
  const context = await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: dpr, serviceWorkers: 'block'});
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page), frames = [];
  cdp.on('Page.screencastFrame', async f => {
    frames.push({t: f.metadata.timestamp, data: f.data});
    cdp.send('Page.screencastFrameAck', {sessionId: f.sessionId}).catch(() => {});
  });
  await page.addInitScript(() => {
    window.__fps = []; let n = 0, last = performance.now();
    const tick = now => { n++; if (now - last >= 1000) { window.__fps.push(n); n = 0; last = now; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    localStorage.setItem('after-the-flood-tutorial', '1');
    localStorage.setItem('after-the-flood-first-cut', '1');
    localStorage.setItem('after-the-flood-cleared', '3');
    const Orig = window.AudioContext;
    window.__audio = {chunks: [], startedAt: 0, peak: 0};
    window.AudioContext = class extends Orig {
      constructor(...a) {
        super(...a);
        const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'destination').get.call(this);
        const tap = BaseAudioContext.prototype.createGain.call(this);
        tap.connect(real);
        const sink = this.createMediaStreamDestination(); tap.connect(sink);
        Object.defineProperty(this, 'destination', {value: tap});
        const rec = new MediaRecorder(sink.stream, {mimeType: 'audio/webm;codecs=opus'});
        rec.ondataavailable = e => window.__audio.chunks.push(e.data);
        rec.start(200); window.__audio.startedAt = Date.now(); window.__audio.rec = rec;
      }
    };
  });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.log('PAGE ERROR', e.message); });
  await page.goto('http://localhost:8099/');
  await page.waitForTimeout(800);
  const where = await page.evaluate(() => ({stage, name: level.name}));
  console.log('opened on', JSON.stringify(where));
  if (where.name !== 'Sluice') await page.evaluate(() => startLevel(3));
  await cdp.send('Page.startScreencast', {format: 'jpeg', quality: 90, maxWidth: 390 * dpr, maxHeight: 844 * dpr, everyNthFrame: 1});
  await page.click('#sound');                         // sound on, as a player would
  await page.evaluate(() => startLevel(3));           // a fresh board: the gate clock starts at 0
  await page.waitForTimeout(2600);
  const box = await page.evaluate(() => { const r = canvas.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; });
  const at = (x, y) => ({x: box.x + x * box.w / 480, y: box.y + y * box.h / 600});
  const cycle = () => page.evaluate(() => gateTime % level.gate.period);
  // Waits for the gate clock to reach t (seconds into the cycle), from where it is now.
  const waitCycle = t => page.waitForFunction(t => { const c = gateTime % level.gate.period; return c >= t && c < t + .25; }, t, {polling: 'raf', timeout: 20000});
  // One stroke from the left bank to the right, across both ropes a little below their posts.
  async function release() {
    const g = await page.evaluate(() => ropes.map(r => { const e = endpoint(r); return {x: r.x, y: r.y, ex: e.x, ey: e.y}; }));
    const y = g[0].y + (g[0].ey - g[0].y) * .4, a = at(g[0].x + 18, y), z = at(g[1].x - 18, y);
    const before = await page.evaluate(() => +(gateTime % level.gate.period).toFixed(2));
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(z.x, z.y, {steps: 4}); await page.mouse.up();
    const after = await page.evaluate(() => ({cut: ropes.map(r => r.cut), cutAt: ropes.map(r => +(r.cutAt ?? -1).toFixed(2)), cycle: +(gateTime % level.gate.period).toFixed(2), gate: gateState().label}));
    console.log('stroke from cycle', before, JSON.stringify(after), after.cut.every(Boolean) ? '' : 'UNEXPECTED');
    return after;
  }
  const shot = async name => { if (review) await page.screenshot({path: path.join(review, name)}); };

  // Attempt 1: let go just after the gate has shut. The raft reaches it while it is closed.
  await waitCycle(4.9);
  await release();
  console.log('status', await page.evaluate(() => message.textContent));
  await page.waitForFunction(() => outcome === 'lost', null, {timeout: 15000});
  const lost = await page.evaluate(() => ({title: resultTitle.textContent, text: message.textContent, gate: gateState().label, against: rafts[0].againstGate}));
  console.log('attempt 1', JSON.stringify(lost));
  await page.waitForTimeout(2600);
  await shot('sluice-failure-closed-gate.png');
  await page.click('#replay-action');                 // Try again
  console.log('retry', await page.evaluate(() => message.textContent));
  await page.waitForTimeout(1200);

  // Attempt 2: let go while the gate is still shut, timed so the raft (about 1.1 s away) meets it opening.
  await waitCycle(.5);
  const second = await release();
  console.log('status', await page.evaluate(() => message.textContent));
  await page.waitForFunction(() => rafts[0].y > level.gate.y - 30, null, {polling: 'raf', timeout: 10000});
  await page.waitForTimeout(140);
  await shot('sluice-raft-passing-through.png');
  console.log('passing', JSON.stringify(await page.evaluate(() => ({y: +rafts[0].y.toFixed(1), gate: gateState().label, opening: +gateState().opening.toFixed(2), cycle: +(gateTime % level.gate.period).toFixed(2)}))));
  await page.waitForFunction(() => outcome === 'won' || outcome === 'lost', null, {timeout: 15000});
  const outcome2 = await page.evaluate(() => outcome);
  console.log('attempt 2', outcome2, 'released at cycle', second.cycle, JSON.stringify(await page.evaluate(() => message.textContent)));
  if (outcome2 !== 'won') throw new Error('the timed release did not win');
  await page.waitForFunction(() => crossed > .5, null, {timeout: 20000}); await shot('sluice-keeper-crossing.png');
  await page.waitForFunction(() => entered >= 1 && restored >= 1, null, {timeout: 30000});
  await page.waitForTimeout(1500); await shot('sluice-restored-environment.png');
  if (review) await page.locator('.board canvas').screenshot({path: path.join(review, 'sluice-restored-board.png')});
  await page.waitForFunction(() => !next.hidden, null, {timeout: 30000});
  await page.waitForTimeout(1200); await shot('sluice-completion-card.png');
  console.log('card', JSON.stringify(await page.evaluate(() => ({title: resultTitle.textContent, next: next.textContent, indicator: gateIndicator.textContent}))));
  await page.waitForTimeout(4000);
  const audio = await page.evaluate(async () => {
    window.__audio.rec.stop(); await new Promise(r => setTimeout(r, 400));
    const blob = new Blob(window.__audio.chunks, {type: 'audio/webm'});
    const data = new Uint8Array(await blob.arrayBuffer()); let s = '';
    for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000));
    return {b64: btoa(s), startedAt: window.__audio.startedAt};
  });
  fs.writeFileSync(path.join(tmp, 'audio.webm'), Buffer.from(audio.b64, 'base64'));
  await cdp.send('Page.stopScreencast');
  console.log('frames per second', JSON.stringify(await page.evaluate(() => window.__fps)));
  await context.close(); await browser.close();
  console.log('page errors', errors.length);
  // Constant 30 fps from the timestamped frames; the audio starts when its context did.
  const t0 = frames[0].t, list = [];
  frames.forEach((f, i) => {
    const name = path.join(tmp, 'f' + String(i).padStart(5, '0') + '.jpg');
    fs.writeFileSync(name, Buffer.from(f.data, 'base64'));
    const following = frames[i + 1] ? frames[i + 1].t : f.t + 0.1;
    list.push("file '" + name.replace(/\\/g, '/') + "'", 'duration ' + Math.max(0.001, following - f.t).toFixed(4));
  });
  fs.writeFileSync(path.join(tmp, 'frames.txt'), list.join('\n'));
  const delay = audio.startedAt / 1000 - t0;
  console.log('frames', frames.length, 'seconds', (frames.at(-1).t - t0).toFixed(1), 'audio delay', delay.toFixed(3));
  const audioIn = delay >= 0 ? ['-itsoffset', String(delay), '-i', path.join(tmp, 'audio.webm')] : ['-ss', String(-delay), '-i', path.join(tmp, 'audio.webm')];
  execFileSync(ffmpeg, ['-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'frames.txt'), ...audioIn,
    '-map', '0:v', '-map', '1:a', '-vf', 'fps=30,pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20',
    '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out], {stdio: 'ignore'});
  console.log('wrote', out);
})().catch(e => { console.error(e); process.exit(1); });   // exit even with the browser still open
