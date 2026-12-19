// Analytics checks (no network, no browser): dist/analytics.js, river.js, game.js and install.js run together in a Node vm with a
// mock DOM. window.dataLayer is the mocked collector: it is exactly what gtag.js would send, so every event, its parameters, the
// consent commands and the single page_view (the one config command) are read from it. Nothing is ever fetched.
// Usage: node scripts/check-analytics.cjs
'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {createContext, runInContext} = require('node:vm');

const PRODUCTION = 'https://aftertheflood.onrender.com/';
const ID = 'G-LPJT7RSZWC';
const source = file => readFileSync(resolve(__dirname, '../dist', file), 'utf8');
const files = Object.fromEntries(['river.js', 'analytics.js', 'game.js', 'install.js'].map(file => [file, source(file)]));
const drawing = new Proxy({createImageData:(w, h) => ({data:new Uint8ClampedArray(w * h * 4)})},
  {get:(target, key) => target[key] ?? (() => ({addColorStop(){}}))});

class Element {
  constructor(selector = '', tag = '') {
    this.id = selector.startsWith('#') ? selector.slice(1) : '';
    this.tag = tag || (selector.startsWith('#') ? '' : selector);
    this.events = {}; this.children = []; this.dataset = {}; this.attributes = {};
    this.classList = {remove(){}, toggle(){}};
    this.style = new Map(); this.style.setProperty = this.style.set.bind(this.style);
  }
  addEventListener(name, action) { this.events[name] = action; }
  getContext() { return drawing; }
  getBoundingClientRect() { return {left:0, top:0, width:480, height:600}; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
  replaceChildren() {}
  setPointerCapture() {}
  hasPointerCapture() { return false; }
  focus() {}
  matches(selector) {
    return selector.split(',').map(part => part.trim()).some(part =>
      part === '#' + this.id || (this.tag && part === this.tag) || (part === '[data-consent]' && 'consent' in this.dataset));
  }
  closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest?.(selector) ?? null; }
}

// One page load. Returns the game's run(), the collector and the page's mocks.
function load({href = PRODUCTION, storage = new Map(), referrer = '', apple = false, standalone = false,
  breakStorage = false, breakCollector = false} = {}) {
  const elements = new Map(), scripts = [], docListeners = {}, winListeners = {}, cookies = [], sheets = [], replaced = [];
  const get = selector => {
    if (!elements.has(selector)) elements.set(selector, new Element(selector));
    return elements.get(selector);
  };
  const url = new URL(href);
  const document = {
    createElement: tag => new Element('', tag),
    querySelector: get, getElementById: id => get('#' + id), querySelectorAll: () => [],
    head: {appendChild: element => scripts.push(element)},
    addEventListener: (type, action) => (docListeners[type] ??= []).push(action),
    referrer, title: 'After the Flood',
    get cookie() { return '_ga=GA1.1.1; _ga_LPJT7RSZWC=GS1.1; other=1'; },
    set cookie(value) { cookies.push(value); }
  };
  const localStorage = breakStorage
    ? {getItem() { throw new Error('storage blocked'); }, setItem() { throw new Error('storage blocked'); }}
    : {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value))};
  const context = createContext({
    document, localStorage, URL, URLSearchParams, Date,
    location: {href, protocol: url.protocol, hostname: url.hostname, origin: url.origin, pathname: url.pathname, search: url.search},
    navigator: {userAgent: apple ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' : 'Mozilla/5.0 (Linux; Android 14)',
      platform: apple ? 'iPhone' : 'Linux armv8l', maxTouchPoints: 5, ...(apple && standalone ? {standalone: true} : {})},
    matchMedia: query => ({matches: /standalone/.test(query) && standalone && !apple, addEventListener(){}}),
    requestAnimationFrame() {}, performance: {now: () => 0},
    addEventListener: (type, action) => (winListeners[type] ??= []).push(action),
    history: {state: null, replaceState: (state, title, address) => replaced.push(address)},
    GameSheets: {open: id => sheets.push('open:' + id), close: () => sheets.push('close')}
  });
  context.window = context;
  if (breakCollector) context.dataLayer = {push() { throw new Error('collector failed'); }};
  const run = script => runInContext(script, context);
  for (const file of ['river.js', 'analytics.js', 'game.js', 'install.js']) run(files[file]);
  for (const action of docListeners.DOMContentLoaded ?? []) action();
  const fire = (type, target) => { for (const action of docListeners[type] ?? []) action({type, target}); };
  const consentButton = (choice, sheet = '#consent-sheet') => {
    const button = new Element('', 'button'); button.dataset.consent = choice; get(sheet).append(button); return button;
  };
  const page = {
    run, elements: get, scripts, cookies, sheets, replaced, storage, context,
    frames: (count, rate = 60) => run(`for(let i=0;i<${count};i++)advance(1/${rate});draw();`),
    cut: (...indices) => run(`${JSON.stringify(indices)}.forEach(i=>cut(i))`),
    until: (max = 900) => run(`for(let i=0;i<${max}&&!outcome;i++)advance(1/60);outcome`),
    touchBoard: () => fire('pointerdown', get('canvas')),
    click: target => fire('click', target),
    openHelp: () => fire('click', get('#open-help')),
    choose: (choice, sheet) => fire('click', consentButton(choice, sheet)),
    winEvent: (type, extra = {}) => { for (const action of winListeners[type] ?? []) action({type, preventDefault(){}, ...extra}); },
    // The collector: everything gtag.js would have sent, in order.
    layer: () => Array.isArray(context.dataLayer) ? JSON.parse(JSON.stringify(context.dataLayer.map(entry => Array.from(entry)))) : null,
    events: () => (page.layer() ?? []).filter(([command]) => command === 'event').map(([, name, params]) => ({name, ...params})),
    named: name => page.events().filter(event => event.name === name),
    configs: () => (page.layer() ?? []).filter(([command]) => command === 'config')
  };
  return page;
}
const granted = (entries = {}) => new Map([['after-the-flood-analytics-consent', 'granted'], ...Object.entries(entries)]);
const winWorkshop = page => {
  page.cut(0, 1); page.frames(240); page.cut(3, 4, 5);
  assert.equal(page.until(), 'won', 'the Workshop route wins');
};
const loseWorkshop = page => { page.cut(0, 1, 2); assert.equal(page.until(), 'lost'); };
const winLocks = page => {
  page.frames(80); page.cut(0, 1, 2); page.frames(400);
  page.run('ropes.forEach((rope,i)=>{if(i>=3)cut(i);})');
  assert.equal(page.until(), 'won', 'the Locks route wins');
};
const FAILURES = ['missed_gap', 'out_of_order', 'guide_rope_lost', 'gate_closed', 'raft_lost'];

// --- 1. Production hostname only ------------------------------------------------------------------
for (const href of ['http://localhost:8080/', 'http://192.168.1.20:8080/', 'http://aftertheflood.onrender.com/',
  'https://aftertheflood-preview.onrender.com/', 'https://example.com/aftertheflood.onrender.com/']) {
  const page = load({href, storage: granted()});
  page.touchBoard(); winWorkshop(page); page.openHelp();
  assert.equal(page.layer(), null, href + ': no collector at all');
  assert.equal(page.scripts.length, 0, href + ': gtag.js is never requested');
  assert.equal(page.sheets.length, 0, href + ': no analytics question');
  assert.equal(page.run('GameAnalytics.consent()'), 'granted', href + ': the stored choice is still read');
}

// --- 2. New player, no choice yet: nothing loads, nothing is sent -----------------------------------
{
  const storage = new Map(), page = load({storage, href: PRODUCTION + '?utm_source=newsletter&utm_medium=email&utm_campaign=launch&email=me%40example.com&name=Ann#secret'});
  assert.deepEqual(page.sheets, ['open:consent-sheet'], 'the first visit asks');
  assert.equal(page.layer(), null); assert.equal(page.scripts.length, 0);
  // Play before Allow is not recorded and not queued: no collector, no script, nothing waiting.
  page.touchBoard(); page.openHelp(); page.openHelp();
  assert.equal(page.layer(), null, 'nothing is queued before a choice');
  assert.equal(page.scripts.length, 0);
  // Allow: gtag.js is requested once, with consent defaults, no ad signals and one page_view. The only event is this visit's
  // launch: the board start, the tutorial's start, the first touch and Help from before Allow are gone for good.
  page.choose('granted');
  assert.deepEqual(page.sheets, ['open:consent-sheet', 'close']);
  assert.equal(storage.get('after-the-flood-analytics-consent'), 'granted');
  assert.equal(page.scripts.length, 1);
  assert.equal(page.scripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=' + ID);
  assert.equal(page.scripts[0].async, true);
  const layer = page.layer();
  assert.deepEqual(layer[0], ['consent', 'default', {analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'}]);
  assert.deepEqual(layer.slice(1, 3), [['set', 'allow_google_signals', false], ['set', 'allow_ad_personalization_signals', false]]);
  const CLEAN = PRODUCTION + '?utm_source=newsletter&utm_medium=email&utm_campaign=launch';
  assert.deepEqual(layer[3], ['set', {page_location: CLEAN, page_referrer: '', page_title: 'After the Flood'}], 'every later hit, automatic ones included, inherits the clean address');
  const [config] = page.configs();
  assert.equal(config[1], ID);
  assert.equal(config[2].page_location, CLEAN, 'only the approved UTM parameters survive: no email, name or fragment');
  assert.equal(config[2].allow_google_signals, false);
  assert.equal(config[2].allow_ad_personalization_signals, false);
  assert.equal(config[2].page_referrer, '');
  assert.deepEqual(page.replaced, [CLEAN], 'the address bar is made clean before gtag.js can read it');
  assert.deepEqual(page.events(), [{name: 'game_launch', launch_mode: 'browser'}]);
  // From here on, play is recorded: the first touch, and the first rope ever cut.
  page.touchBoard();
  page.cut(0);
  assert.deepEqual(page.events().map(event => event.name), ['game_launch', 'game_start', 'tutorial_complete']);
  assert.deepEqual(page.named('game_start')[0], {name: 'game_start', level_name: 'Workshop', level_number: 1});
  assert.deepEqual(page.named('tutorial_complete')[0], {name: 'tutorial_complete', level_name: 'Workshop', level_number: 1});
  assert.equal(page.named('tutorial_begin').length + page.named('level_start').length, 0, 'those happened before consent');
  // Once per page load / once per attempt: more touches, cuts, Help openings and restarts add nothing of those kinds.
  page.touchBoard(); page.touchBoard(); page.click(page.elements('#cut-buttons'));
  page.openHelp(); page.openHelp();
  assert.equal(page.named('game_start').length, 1);
  assert.equal(page.named('hint_used').length, 1);
  assert.deepEqual(page.named('hint_used')[0], {name: 'hint_used', level_name: 'Workshop', level_number: 1});
  // The first cut is made: a restart shows no demonstration and reports no second tutorial.
  page.elements('#reset').events.click();
  assert.equal(page.named('tutorial_begin').length, 0);
  assert.equal(page.named('tutorial_complete').length, 1);
  assert.deepEqual(page.named('level_start')[0], {name: 'level_start', level_name: 'Workshop', level_number: 1, chapter_number: 1, attempt_number: 2, is_replay: false});
  assert.deepEqual(page.named('level_retry')[0], {name: 'level_retry', level_name: 'Workshop', level_number: 1, attempt_number: 2});
  page.openHelp();
  assert.equal(page.named('hint_used').length, 2, 'Help counts once per attempt');
  // A loss: one level_end with a controlled failure reason.
  loseWorkshop(page);
  page.frames(600);                                         // frames after the result add nothing
  const lost = page.named('level_end');
  assert.equal(lost.length, 1);
  assert.equal(lost[0].success, false);
  assert.equal(lost[0].attempt_number, 2);
  assert.equal(lost[0].ropes_cut, 3);
  assert.equal(lost[0].is_replay, false);
  assert.ok(FAILURES.includes(lost[0].failure_reason), lost[0].failure_reason);
  assert.ok(lost[0].duration_seconds > 1 && lost[0].duration_seconds < 20, 'play time: ' + lost[0].duration_seconds);
  // Try again, then the first win: success, no failure_reason, not a replay; the restoration frames add nothing.
  page.elements('#reset').events.click();
  winWorkshop(page);
  page.run('finish("won","again")');                         // a second finish of the same attempt is ignored
  page.frames(1500);
  const ends = page.named('level_end');
  assert.equal(ends.length, 2, 'exactly one level_end per attempt');
  const won = ends[1];
  assert.equal(won.success, true); assert.equal(won.attempt_number, 3); assert.equal(won.is_replay, false);
  assert.equal(won.ropes_cut, 5); assert.equal('failure_reason' in won, false);
  assert.ok(won.duration_seconds > 3 && won.duration_seconds < 15, 'play time: ' + won.duration_seconds);
  assert.equal(page.named('chapter_complete').length, 0);
  // Replaying a cleared board is a replay (and a retry); Continue starts the next board fresh.
  page.elements('#reset').events.click();
  assert.deepEqual(page.named('level_start').at(-1), {name: 'level_start', level_name: 'Workshop', level_number: 1, chapter_number: 1, attempt_number: 4, is_replay: true});
  winWorkshop(page);
  assert.equal(page.named('level_end').at(-1).is_replay, true);
  page.frames(1500);
  page.elements('#next').events.click();
  assert.deepEqual(page.named('level_start').at(-1), {name: 'level_start', level_name: 'Bakery', level_number: 2, chapter_number: 1, attempt_number: 1, is_replay: false});
  assert.equal(page.named('level_retry').length, 3, 'three restarts of the Workshop; Continue is not a retry');
  assert.equal(page.configs().length, 1, 'one page_view for the page load');
  // Every parameter is a number, boolean or short string; nothing personal or URL-like.
  for (const event of page.events())
    for (const [key, value] of Object.entries(event)) {
      assert.ok(['string', 'number', 'boolean'].includes(typeof value), event.name + '.' + key);
      assert.ok(!/[@/]|https?:/.test(String(value)), event.name + '.' + key + ' = ' + value);
    }
  // The saved-progress format is unchanged: the same keys and values, plus only the consent choice.
  assert.deepEqual([...storage.keys()].sort(), ['after-the-flood-analytics-consent', 'after-the-flood-cleared', 'after-the-flood-first-cut']);
  assert.equal(storage.get('after-the-flood-cleared'), '1'); assert.equal(storage.get('after-the-flood-first-cut'), '1');
}

// --- 2b. Sanitised addresses, referrers and campaign values; nothing else can leave ----------------------
{
  const dirty = 'https://user:pw@aftertheflood.onrender.com/play/index.html?utm_source=a%40b.com&utm_medium=cpc&utm_campaign=Spring_2026-launch' +
    '&utm_term=has%20space&utm_content=%3Cscript%3E&utm_id=5551234567890&utm_source=second&gclid=zzz&fbclid=yyy&q=secret&email=me%40x.org#token=abc';
  const page = load({storage: granted(), href: dirty, referrer: 'https://www.google.com/search?q=my+name+is+ann&token=1'});
  const CLEAN = 'https://aftertheflood.onrender.com/play/index.html?utm_medium=cpc&utm_campaign=Spring_2026-launch';
  assert.equal(page.configs()[0][2].page_location, CLEAN, 'bad campaign values, extra parameters, credentials and fragment are dropped');
  assert.equal(page.configs()[0][2].page_referrer, 'https://www.google.com/', 'the referrer is only its origin');
  assert.deepEqual(page.replaced, [CLEAN]);
  const referrers = {
    'https://news.example.org:8443/a/b?token=1#x': 'https://news.example.org:8443/',
    'https://aftertheflood.onrender.com/elsewhere?x=1': '',
    'http://192.168.1.5/page?email=a': '', 'https://localhost/x': '', 'android-app://com.google.android.gm': '', 'not a url': ''
  };
  for (const [referrer, expected] of Object.entries(referrers))
    assert.equal(load({storage: granted(), referrer}).configs()[0][2].page_referrer, expected, referrer);
  // Every command and event the page ever pushes is on a fixed list, and every address in it is clean.
  const all = load({storage: granted(), href: dirty, referrer: 'https://www.google.com/search?q=x'});
  all.touchBoard(); all.cut(0); all.openHelp(); all.elements('#reset').events.click(); loseWorkshop(all);
  all.winEvent('appinstalled');
  const names = new Set(['game_launch', 'game_start', 'tutorial_begin', 'tutorial_complete', 'chapter_complete', 'pwa_install_requested', 'level_start', 'level_retry', 'level_end', 'hint_used', 'pwa_installed']);
  for (const [command, a, b] of all.layer()) {
    assert.ok(['consent', 'set', 'js', 'config', 'event'].includes(command), 'command ' + command);
    if (command === 'event') assert.ok(names.has(a), 'event ' + a);
    for (const value of [a, b]) for (const address of [value?.page_location, value?.page_referrer])
      if (address) assert.ok(/^https:\/\/[^?#@]*(\?(utm_[a-z]+=[A-Za-z0-9._~-]+&?)+)?$/.test(address), 'address ' + address);
  }
  assert.equal(all.layer().filter(([command]) => command === 'config').length, 1);
  assert.ok(!JSON.stringify(all.layer()).match(/secret|token|zzz|yyy|me%40|user:pw|@/), 'no stray identifier anywhere in the collector');
}

// --- 3. Decline: nothing is ever loaded or sent, on this load or the next --------------------------
{
  const storage = new Map(), page = load({storage});
  page.touchBoard(); page.cut(0);
  page.choose('denied');
  assert.equal(storage.get('after-the-flood-analytics-consent'), 'denied');
  page.frames(240); page.openHelp(); page.elements('#reset').events.click(); winWorkshop(page);
  assert.equal(page.layer(), null); assert.equal(page.scripts.length, 0);
  const next = load({storage});
  assert.deepEqual(next.sheets, [], 'a declined player is not asked again');
  next.run('startLevel(0)'); next.touchBoard(); winWorkshop(next);   // the save resumes on the Bakery
  assert.equal(next.layer(), null); assert.equal(next.scripts.length, 0);
  // Changing the choice later (Help > Privacy) starts analytics then, with one page_view, and only new events.
  next.choose('granted', '#privacy-sheet');
  assert.deepEqual(next.sheets, [], 'the privacy sheet stays open');
  assert.equal(next.scripts.length, 1); assert.equal(next.configs().length, 1);
  assert.deepEqual(next.events(), [{name: 'game_launch', launch_mode: 'browser'}], 'only the launch from the moment of consent; nothing from before');
  next.elements('#reset').events.click();
  assert.equal(next.named('level_start').length, 1);
}

// --- 4. Withdrawing consent mid-visit, and granting it again -----------------------------------------
{
  const storage = granted(), page = load({storage});
  assert.deepEqual(page.sheets, [], 'a player who chose is not asked');
  assert.equal(page.scripts.length, 1, 'a granted choice loads gtag.js at once');
  assert.equal(page.named('level_start').length, 1);
  page.choose('denied', '#privacy-sheet');
  assert.deepEqual(page.layer().at(-1), ['consent', 'update', {analytics_storage: 'denied'}]);
  assert.equal(page.context['ga-disable-' + ID], true);
  assert.ok(page.cookies.some(cookie => cookie.startsWith('_ga=;expires=Thu, 01 Jan 1970')), 'GA cookies are removed');
  assert.ok(page.cookies.some(cookie => cookie.startsWith('_ga_LPJT7RSZWC=;')));
  assert.ok(!page.cookies.some(cookie => cookie.startsWith('other=')), 'other cookies are left alone');
  const before = page.layer().length;
  page.touchBoard(); winWorkshop(page); page.openHelp();
  assert.equal(page.layer().length, before, 'nothing is queued after Decline');
  page.choose('granted', '#privacy-sheet');
  assert.equal(page.context['ga-disable-' + ID], false);
  assert.deepEqual(page.layer().at(-1), ['consent', 'update', {analytics_storage: 'granted'}]);
  assert.equal(page.configs().length, 1, 'no second page_view'); assert.equal(page.scripts.length, 1);
}

// --- 5. Returning player mid-chapter -------------------------------------------------------------------
{
  const page = load({storage: granted({'after-the-flood-first-cut': '1', 'after-the-flood-cleared': '2'})});
  assert.deepEqual(page.events().map(event => event.name), ['game_launch', 'level_start']);
  assert.deepEqual(page.named('level_start')[0], {name: 'level_start', level_name: 'Mill', level_number: 3, chapter_number: 1, attempt_number: 1, is_replay: false});
  page.cut(0, 1, 3, 4); page.frames(360); page.cut(6, 7, 8, 9);
  assert.equal(page.until(), 'won');
  assert.equal(page.named('level_end')[0].success, true);
  assert.equal(page.named('tutorial_begin').length + page.named('tutorial_complete').length, 0, 'no tutorial for a returning player');
  // Picking an earlier, cleared board from the list is a replay, not a retry.
  page.run('startLevel(0)');
  assert.deepEqual(page.named('level_start').at(-1), {name: 'level_start', level_name: 'Workshop', level_number: 1, chapter_number: 1, attempt_number: 1, is_replay: true});
  assert.equal(page.named('level_retry').length, 0);
}

// --- 6. Gate loss reason, and the chapter's completion --------------------------------------------
{
  const page = load({storage: granted({'after-the-flood-first-cut': '1', 'after-the-flood-cleared': '3'})});
  page.run('ropes.forEach((rope,i)=>cut(i))');               // released at once: the Sluice gate is shut
  assert.equal(page.until(), 'lost');
  assert.equal(page.named('level_end')[0].failure_reason, 'gate_closed');
  const storage = granted({'after-the-flood-first-cut': '1', 'after-the-flood-cleared': '4'}), locks = load({storage});
  assert.equal(locks.named('level_start')[0].level_name, 'Locks');
  winLocks(locks);
  locks.frames(1500);
  assert.deepEqual(locks.named('chapter_complete'), [{name: 'chapter_complete', chapter_number: 1, levels_completed: 5}]);
  assert.equal(locks.named('level_end').length, 1);
  // Replaying the Locks and winning again: a replayed win, and no second chapter completion.
  locks.elements('#reset').events.click(); winLocks(locks); locks.frames(1500);
  assert.equal(locks.named('chapter_complete').length, 1);
  assert.deepEqual(locks.named('level_end').map(event => [event.success, event.is_replay]), [[true, false], [true, true]]);
  // Reopening the finished save: the chapter screen, with no start, result or completion reported.
  const reopened = load({storage});
  assert.equal(reopened.run('outcome'), 'won');
  assert.deepEqual(reopened.events().map(event => event.name), ['game_launch']);
  reopened.frames(1500);
  assert.deepEqual(reopened.events().map(event => event.name), ['game_launch']);
  // Its replay buttons start a replayed attempt.
  reopened.elements('#reset').events.click();
  assert.deepEqual(reopened.named('level_start')[0], {name: 'level_start', level_name: 'Locks', level_number: 5, chapter_number: 1, attempt_number: 1, is_replay: true});
}

// --- 7. Launch mode and installation -------------------------------------------------------------------
{
  const app = load({storage: granted(), standalone: true});
  assert.deepEqual(app.named('game_launch')[0], {name: 'game_launch', launch_mode: 'standalone'});
  const iosApp = load({storage: granted(), apple: true, standalone: true});
  assert.equal(iosApp.named('game_launch')[0].launch_mode, 'standalone');
  // Chromium: the button opens the browser's prompt; appinstalled confirms the installation.
  const chrome = load({storage: granted()});
  let prompted = 0;
  chrome.winEvent('beforeinstallprompt', {prompt: async () => { prompted++; }});
  chrome.elements('#install-game').events.click();
  assert.equal(prompted, 1);
  assert.deepEqual(chrome.named('pwa_install_requested'), [{name: 'pwa_install_requested', installation_method: 'browser_prompt'}]);
  chrome.winEvent('appinstalled'); chrome.winEvent('appinstalled');
  assert.deepEqual(chrome.named('pwa_installed'), [{name: 'pwa_installed', installation_method: 'browser_prompt'}]);
  // Installed from the browser's own menu, without the button.
  const menu = load({storage: granted()});
  menu.winEvent('appinstalled');
  assert.deepEqual(menu.named('pwa_installed'), [{name: 'pwa_installed', installation_method: 'browser_menu'}]);
  // iPhone: the button shows the steps; Safari never reports an installation.
  const ios = load({storage: granted(), apple: true});
  ios.elements('#install-game').events.click(); ios.elements('#install-game').events.click();
  assert.deepEqual(ios.named('pwa_install_requested'), [{name: 'pwa_install_requested', installation_method: 'ios_instructions'}]);
  assert.equal(ios.named('pwa_installed').length, 0);
}

// --- 8. Failures never reach the game ---------------------------------------------------------------
{
  // Storage that throws (some private modes): no choice can be read or kept, the game still plays and asks again.
  const blocked = load({breakStorage: true});
  blocked.touchBoard(); blocked.choose('granted'); winWorkshop(blocked);
  // A collector that throws on every push: every event fails inside analytics.js, the game plays on.
  const broken = load({storage: granted(), breakCollector: true});
  broken.touchBoard(); broken.openHelp(); loseWorkshop(broken);
  broken.elements('#reset').events.click(); winWorkshop(broken); broken.frames(900);
  broken.choose('denied', '#privacy-sheet'); broken.choose('granted', '#privacy-sheet');
  // The game with no analytics.js at all (also what check-puzzles.cjs runs).
  const context = createContext({document: {createElement: () => new Element(), querySelector: s => new Element(s)},
    requestAnimationFrame() {}, matchMedia: () => ({matches: false}), localStorage: {getItem: () => null, setItem() {}}});
  for (const file of ['river.js', 'game.js']) runInContext(files[file], context);
  runInContext('cut(0);for(let i=0;i<120;i++)advance(1/60);', context);
}

console.log('Passed analytics: production hostname only; nothing loaded, sent or queued before Allow or after Decline; ' +
  'one page_view per load; consent defaults, no ad signals; sanitised address, referrer and campaign values on every hit; every event and parameter; ' +
  'once-only and once-per-attempt events; new, returning and finished saves; retries and replays; failure reasons; ' +
  'withdrawing and restoring consent; installation; failures contained.');
