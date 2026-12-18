// Records the whole Locks finale at 390x844 with the game's own audio: raft A let go by a real mouse stroke across its three ropes as
// the gate's lanterns turn amber, then raft B the same way on a later opening; both dock, the span comes down, and the keeper, the
// carpenter, the baker and the miller cross and go in at the lock-keeper's door while the lanterns and the windows light, then the
// chapter card. Nothing is docked, positioned or timed by script except waiting for the gate to start opening.
//   node scripts/capture-locks.cjs <playwright-dir> <ffmpeg-with-x264-aac> <out.mp4> [review-dir]
// Needs the local server (node scripts/serve.cjs --port 8099). Video: DevTools screencast frames at the viewport's size times DPR
// (default 1: 390x844); audio: tapped from the game's AudioContext (MediaRecorder); muxed afterwards. Screenshots of the finale's
// moments go to review-dir if given.
const [playwrightDir, ffmpeg, out, review] = process.argv.slice(2);
const {chromium} = require(playwrightDir);
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'locks-'));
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
    localStorage.setItem('after-the-flood-cleared', '4');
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
  await cdp.send('Page.startScreencast', {format: 'jpeg', quality: 90, maxWidth: 390 * dpr, maxHeight: 844 * dpr, everyNthFrame: 1});
  await page.click('#sound');                         // sound on, as a player would
  await page.evaluate(() => startLevel(4));           // a fresh board: the gate clock starts at 0
  await page.waitForTimeout(1800);
  const box = await page.evaluate(() => { const r = canvas.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; });
  const at = (x, y) => ({x: box.x + x * box.w / 480, y: box.y + y * box.h / 600});
  const shot = async name => { if (review) await page.screenshot({path: path.join(review, name)}); };
  // One stroke across one raft's three ropes, just below the platform, as the lanterns turn amber.
  async function release(raft) {
    await page.waitForFunction(() => gateState().label === 'Closed', null, {polling: 'raf', timeout: 20000});
    await page.waitForFunction(() => gateState().label === 'Opening', null, {polling: 'raf', timeout: 20000});
    const [x0, x1] = raft ? [242, 410] : [70, 238], a = at(x0, 100), z = at(x1, 100);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(a.x + (z.x - a.x) * i / 12, a.y); await page.waitForTimeout(8); }
    await page.mouse.up();
    const after = await page.evaluate(() => ({cut: ropes.map(r => r.cut ? 1 : 0).join(''), gate: gateState().label}));
    console.log('raft', raft ? 'B' : 'A', 'released', JSON.stringify(after));
    await page.waitForFunction(r => rafts[r].phase === 'docked' || outcome === 'lost', raft, {timeout: 15000});
    if (await page.evaluate(() => outcome === 'lost')) throw new Error('lost: ' + await page.evaluate(() => message.textContent));
  }
  await release(0);
  await page.waitForTimeout(600);
  await release(1);
  await page.waitForFunction(() => outcome === 'won', null, {timeout: 15000});
  console.log('won', await page.evaluate(() => message.textContent));
  const moment = async (test, name) => { await page.waitForFunction(test, null, {polling: 'raf', timeout: 30000}); await shot(name); };
  await moment(() => paradeLead() > 150, 'v6.2-finale-1-crossing.png');
  await moment(() => paradeLead() > 400, 'v6.2-finale-2-lanterns-lit.png');
  await moment(() => locksDoorOpen() > .6, 'v6.2-finale-3-door-opening.png');
  await moment(() => entered >= .5, 'v6.2-finale-4-going-in.png');
  await moment(() => awake >= 1, 'v6.2-finale-5-windows-lit.png');
  await page.waitForFunction(() => readout.dataset.result === 'won', null, {timeout: 30000});
  await page.waitForTimeout(1200); await shot('v6.2-finale-6-card.png');
  console.log('card', JSON.stringify(await page.evaluate(() => ({title: resultTitle.textContent, text: message.textContent, buttons: [...document.querySelectorAll('#readout button')].filter(b => !b.hidden).map(b => b.textContent), guide: getComputedStyle(document.querySelector('#guide')).opacity}))));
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
