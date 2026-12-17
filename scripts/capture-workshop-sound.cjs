// Records the Workshop playing in real time with its actual game audio.
//   node scripts/capture-workshop-sound.cjs <playwright-dir> <ffmpeg-with-x264-aac> <out.mp4>
// Needs the local server (node scripts/serve.cjs) on :8099. Video comes from Playwright's
// recorder; audio is tapped from the game's own AudioContext output (MediaRecorder) and the
// two are muxed afterwards. Prints the peak and RMS of what the game produced.
const [playwrightDir, ffmpeg, out] = process.argv.slice(2);
const {chromium} = require(playwrightDir);
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'wsound-'));
(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ['--autoplay-policy=no-user-gesture-required']});
  const t0 = Date.now();
  const context = await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: +(process.env.DPR || 1), serviceWorkers: 'block'});
  const page = await context.newPage();
  // Video: DevTools screencast frames with their capture times (Playwright's recorder needs
  // an ffmpeg build that is not always installed).
  const cdp = await context.newCDPSession(page), frames = [];
  cdp.on('Page.screencastFrame', async f => {
    frames.push({t: f.metadata.timestamp, data: f.data});
    cdp.send('Page.screencastFrameAck', {sessionId: f.sessionId}).catch(() => {});
  });
  await cdp.send('Page.startScreencast', {format: 'jpeg', quality: 90, maxWidth: 390, maxHeight: 844, everyNthFrame: 1});
  await page.addInitScript(() => {
    localStorage.setItem('after-the-flood-tutorial', '1');
    localStorage.setItem('after-the-flood-first-cut', '1');
    const Orig = window.AudioContext;
    window.__audio = {chunks: [], startedAt: 0, peak: 0, windows: []};
    window.AudioContext = class extends Orig {
      constructor(...a) {
        super(...a);
        const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'destination').get.call(this);
        const tap = BaseAudioContext.prototype.createGain.call(this);
        tap.connect(real);
        const sink = this.createMediaStreamDestination(); tap.connect(sink);
        const meter = this.createAnalyser(); meter.fftSize = 2048; tap.connect(meter);
        Object.defineProperty(this, 'destination', {value: tap});
        const rec = new MediaRecorder(sink.stream, {mimeType: 'audio/webm;codecs=opus'});
        rec.ondataavailable = e => window.__audio.chunks.push(e.data);
        rec.start(200); window.__audio.startedAt = Date.now(); window.__audio.rec = rec;
        const buf = new Float32Array(2048); let sum = 0, n = 0, peak = 0, last = performance.now();
        setInterval(() => {
          meter.getFloatTimeDomainData(buf);
          for (const v of buf) { sum += v * v; n++; peak = Math.max(peak, Math.abs(v)); }
          window.__audio.peak = Math.max(window.__audio.peak, peak);
          if (performance.now() - last > 1000) {
            window.__audio.windows.push([+(Math.sqrt(sum / n)).toFixed(4), +peak.toFixed(3)]);
            sum = n = peak = 0; last = performance.now();
          }
        }, 20);
      }
    };
  });
  page.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await page.goto('http://localhost:8099/');
  await page.waitForTimeout(800);
  await page.evaluate(() => { firstCutMade = true; startLevel(0); });
  await page.waitForTimeout(1500);
  await page.click('#sound');                       // sound on: the river starts
  await page.waitForTimeout(5500);                  // ambience on its own
  const state = await page.evaluate(() => ({on: Sfx.on, label: sound.getAttribute('aria-label')}));
  console.log('sound', JSON.stringify(state));
  const guide = await page.evaluate(() => { const b = canvas.getBoundingClientRect(), g = guideEl.getBoundingClientRect(); return {boardBottom: b.bottom, guideTop: g.top}; });
  console.log('guide', JSON.stringify(guide));
  await page.screenshot({path: path.join(tmp, 'start.png')});
  await page.evaluate(() => { cut(0); cut(1); });   // left raft: ropes cut, raft drifts in
  await page.waitForFunction(() => rafts[0].phase === 'docked', null, {timeout: 30000});
  await page.waitForTimeout(1800);
  await page.evaluate(() => { for (const n of [3, 4, 5, 6]) cut(n); });   // right raft
  await page.waitForFunction(() => outcome === 'won', null, {timeout: 30000});
  await page.screenshot({path: path.join(tmp, 'won.png')});
  await page.waitForFunction(() => !next.hidden, null, {timeout: 60000});
  await page.screenshot({path: path.join(tmp, 'card.png')});
  await page.waitForTimeout(9000);                  // restored ambience under the card
  const stats = await page.evaluate(async () => {
    window.__audio.rec.stop(); await new Promise(r => setTimeout(r, 400));
    const blob = new Blob(window.__audio.chunks, {type: 'audio/webm'});
    const data = new Uint8Array(await blob.arrayBuffer()); let s = '';
    for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000));
    return {b64: btoa(s), startedAt: window.__audio.startedAt, peak: window.__audio.peak, windows: window.__audio.windows};
  });
  fs.writeFileSync(path.join(tmp, 'audio.webm'), Buffer.from(stats.b64, 'base64'));
  console.log('peak', stats.peak, 'rms/peak per second', JSON.stringify(stats.windows));
  await cdp.send('Page.stopScreencast');
  await page.evaluate(() => startLevel(0));      // restart after the recording: must not throw or pile up sound
  await page.waitForTimeout(600);
  console.log('after restart: sound', await page.evaluate(() => Sfx.on));
  await context.close(); await browser.close();
  // Constant 30 fps from the timestamped frames; the audio starts when its context did.
  const t0f = frames[0].t, list = [];
  frames.forEach((f, i) => {
    const name = path.join(tmp, 'f' + String(i).padStart(5, '0') + '.jpg');
    fs.writeFileSync(name, Buffer.from(f.data, 'base64'));
    const next = frames[i + 1] ? frames[i + 1].t : f.t + 0.1;
    list.push("file '" + name.replace(/\\/g, '/') + "'", 'duration ' + Math.max(0.001, next - f.t).toFixed(4));
  });
  fs.writeFileSync(path.join(tmp, 'frames.txt'), list.join('\n'));
  const delay = stats.startedAt / 1000 - t0f;
  console.log('frames', frames.length, 'audio delay', delay.toFixed(3));
  execFileSync(ffmpeg, ['-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'frames.txt'),
    '-itsoffset', String(Math.max(0, delay)), '-i', path.join(tmp, 'audio.webm'),
    '-map', '0:v', '-map', '1:a', '-vf', 'fps=30,pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20',
    '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out], {stdio: 'ignore'});
  console.log('frames in', tmp);
})().catch(e => { console.error(e); process.exitCode = 1; });
