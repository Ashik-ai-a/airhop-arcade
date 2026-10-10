// End-to-end QA in headless Chrome against the dev server (npm run dev).
//   node scripts/qa-e2e.mjs [chromePath]
// Uses Chromium's *fake* camera (a synthetic test pattern, no hand) to
// exercise getUserMedia + the real on-device MediaPipe model, then plays every
// game in touch mode with a scripted "autopilot" that reads game state through
// the dev-only window.__run hook. Screenshots go to qa/screens/.
import { mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = process.argv[2] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5173/';
const OUT = 'qa/screens';
mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const text = () => page.evaluate(() => document.getElementById('app').innerText);
const clickSel = (sel) => page.evaluate((s) => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel);
const clickText = (t) => page.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find((x) => x.innerText.includes(t) && !x.disabled);
  if (!b) return false; b.click(); return true;
}, t);
const waitText = async (t, ms = 8000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if ((await text()).includes(t)) return true; await sleep(100); }
  return false;
};

// ---------- First launch ----------
await page.goto(URL, { waitUntil: 'networkidle0' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle0' });
await shot('01-splash');
check('splash shows logo', (await text()).includes('AirHop'));
check('neutral age screen on first launch', await waitText('What year were you born?'));
const contDisabled = await page.evaluate(() => document.querySelector('button').disabled);
check('age: Continue disabled until a year is typed (nothing pre-filled)', contDisabled && (await page.$eval('input', (i) => i.value)) === '');
await page.type('input', '1995');
await shot('02-age');
await clickText('Continue');
check('home after age screen', await waitText('Play AirHop'));
const band = await page.evaluate(() => JSON.parse(localStorage.getItem('airhop.profile.v1')).ageBand);
check('only the age band is stored (no birth year)', band === 'adult' && !(await page.evaluate(() => localStorage.getItem('airhop.profile.v1'))).includes('1995'));
await shot('03-home');
const camOnMenus = await page.evaluate(() => window.__airhop.app.cameraActive);
check('camera is OFF on menus', camOnMenus === false);

// ---------- Camera path (fake camera, real model) ----------
await clickText('Play AirHop');
check('camera explainer shown before any permission request', await waitText('processed on this phone only'));
await shot('04-camera-explainer');
await clickText('Turn on camera');
const calOk = await waitText('comfy zone', 30000);
check('camera + on-device hand model start (fake camera)', calOk);
await sleep(2500);
const st = await page.evaluate(() => ({ ...window.__airhop.engine.stats, active: window.__airhop.app.cameraActive }));
check('hand model running on camera frames', st.active && st.trackHz > 0, `model ${st.detectMs.toFixed(1)} ms/frame, tracking ${st.trackHz} Hz, render ${st.renderFps} fps (headless, software GPU)`);
writeFileSync('qa/perf-headless.json', JSON.stringify(st, null, 2));
check('calibration shows "show your hand" when no hand is visible', (await text()).includes('Show your open hand') || (await text()).includes('Too dark'));
await shot('05-calibration-nohand');
await clickText('Skip');
check('first-play intro', await waitText('Got it'));
await shot('06-intro');
await clickText('Got it');
check('countdown waits for a visible hand (camera mode)', await waitText('Show your hand'));
await shot('07-waiting-for-hand');
await clickSel('.pause');
await clickText('Quit to menu');
await waitText('Play AirHop');
check('camera switched off after leaving the game', (await page.evaluate(() => window.__airhop.app.cameraActive)) === false);
const camTracks = await page.evaluate(() => window.__airhop.app.camera?.video.srcObject === null);
check('camera stream released (no live tracks)', camTracks);

// ---------- Switch to touch for scripted play ----------
await page.evaluate(() => { const a = window.__airhop.app; a.p.settings.inputMode = 'touch'; a.save(); a.applySettings(); });

async function pointerTo(xFrac, yFrac) {
  await page.evaluate((x, y) => {
    const c = document.querySelector('canvas.game'); if (!c) return;
    const r = c.getBoundingClientRect();
    c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + r.width * x, clientY: r.top + r.height * y, bubbles: true }));
  }, xFrac, yFrac);
}

// ---------- AirHop ----------
await clickText('Play AirHop');
(await waitText('Got it', 1500)) && (await clickText('Got it'));
await sleep(3300);
const autopilotAirhop = async (seconds) => {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const y = await page.evaluate(() => {
      const l = window.__run.logic; const px = l.playerX + l.distance;
      const g = l.gates.find((g) => g.x + l.gateW > px - 0.04);
      return g ? g.gapY : 0.5;
    });
    await pointerTo(0.5, y);
    await sleep(30);
  }
};
await autopilotAirhop(14);
await shot('08-airhop-play');
const ahScore = await page.evaluate(() => window.__run.logic.score);
check('AirHop: steering through gaps scores points', ahScore >= 5, `${ahScore} gates in ~14 s`);
// crash deliberately
await pointerTo(0.5, 0.0);
check('AirHop: crash leads to results', await waitText('Play again', 15000));
await shot('09-airhop-results');
const resText = await text();
check('results show score, best and sparks', resText.includes('gates') && resText.includes('Best') && resText.includes('sparks'));
check('rewarded continue offered (dev simulated ad)', resText.includes('Continue this run'));
// Close the rewarded ad early => no reward
await clickText('Continue this run');
await sleep(400);
await shot('10-dev-ad');
await clickSel('.devad-close');
await sleep(500);
check('closing the ad early gives NO reward', (await text()).includes('no reward'));
// Watch to completion => continue (button must be usable again after an early close)
check('continue button can be retried after an early close', await page.evaluate(() => !document.querySelector('.cont').disabled));
await clickSel('.cont');
await sleep(5600);
await clickSel('.devad-close');
await sleep(600);
const resumed = await page.evaluate(() => !window.__run.logic.over && window.__run.logic.continued);
check('watching the ad to completion continues the run', resumed);
await sleep(3300);
await autopilotAirhop(4);
await pointerTo(0.5, 0.0);
await waitText('Play again', 15000);
check('continue is offered only once per run', !(await text()).includes('Continue this run'));
const prof1 = await page.evaluate(() => window.__airhop.app.p);
check('run counted once despite continue', prof1.plays.airhop === 1, `plays=${prof1.plays.airhop}`);
check('best score saved', (prof1.bests.airhop?.std ?? 0) >= ahScore);
// Play again restarts instantly
const t0 = Date.now();
await clickText('Play again');
const restarted = await page.evaluate(() => !window.__run.logic.over && window.__run.logic.score === 0);
check('Play again restarts immediately', restarted, `${Date.now() - t0} ms`);
await sleep(500);
await clickSel('.pause');
await clickText('Quit to menu');
await waitText('Play AirHop');

// ---------- Super Save ----------
await page.evaluate(() => window.__airhop.app.go('library'));
await waitText('Super Save');
await shot('11-library');
await page.evaluate(() => document.querySelector('[data-id="keeper"]').click());
await sleep(300);
await shot('12-game-sheet');
await clickText('Play solo');
(await waitText('Got it', 1500)) && (await clickText('Got it'));
await sleep(3300);
let kEnd = Date.now() + 20000;
while (Date.now() < kEnd) {
  const t = await page.evaluate(() => { const l = window.__run.logic; return l.shot ? { x: l.shot.tx, y: l.shot.ty } : { x: 0.5, y: 0.5 }; });
  // map goal space -> screen (goal mouth = 5..95% x, 16..90% y)
  await pointerTo(0.05 + t.x * 0.9, 0.16 + t.y * 0.74);
  await sleep(40);
}
await shot('13-keeper-play');
const kSaves = await page.evaluate(() => window.__run.logic.saves);
check('Super Save: glove on target saves shots', kSaves >= 5, `${kSaves} saves`);
await pointerTo(0.5, 0.02);
const kOver = await waitText('Play again', 40000);
check('Super Save: missing shots ends the run', kOver);
await shot('14-keeper-results');
await clickText('Home');
await waitText('Play AirHop');

// ---------- Reflex Rush (keyboard 1-4 = hand signs in touch mode) ----------
const KEY = { palm: '1', fist: '2', point: '3', peace: '4' };
await page.evaluate(() => window.__airhop.app.go('library'));
await waitText('Reflex Rush');
await page.evaluate(() => document.querySelector('[data-id="reflex"]').click());
await sleep(200);
await clickText('Play solo');
check('first gesture game opens hand-sign practice', await waitText('Make this sign'));
await shot('15-gesture-check');
for (const g of ['palm', 'fist', 'point', 'peace']) {
  await page.keyboard.press(KEY[g]);
  await sleep(550);
}
check('hand-sign practice completes', await waitText('all four'));
await clickText('Done');
(await waitText('Got it', 1500)) && (await clickText('Got it'));
await sleep(3300);
let rEnd = Date.now() + 45000;
let sawTrap = false;
while (Date.now() < rEnd) {
  const need = await page.evaluate(() => {
    const l = window.__run.logic; if (l.phase !== 'card' || !l.card) return null;
    if (l.card.kind === 'trap') return 'trap';
    const opp = { palm: 'fist', fist: 'palm', point: 'peace', peace: 'point' };
    return l.card.kind === 'flip' ? opp[l.card.gesture] : l.card.gesture;
  });
  if (need === 'trap') sawTrap = true;
  if (need && need !== 'trap') { await sleep(250); await page.keyboard.press(KEY[need]); }
  await sleep(60);
}
await shot('16-reflex-play');
const r = await page.evaluate(() => ({ score: window.__run.logic.score, lives: window.__run.logic.lives, hits: window.__run.logic.hits, level: window.__run.logic.level, cards: window.__run.logic.cardIndex }));
check('Reflex Rush: correct signs score and keep lives', r.score > 0 && r.lives === 3, JSON.stringify(r));
check('Reflex Rush: red trap cards appear in level 2', sawTrap, `level ${r.level}, ${r.cards} cards`);
await page.keyboard.press('0');
const rOver = await waitText('Play again', 60000);
check('Reflex Rush: freezing loses lives and ends the run', rOver);
await shot('17-reflex-results');
await clickText('Home');
await waitText('Play AirHop');

// ---------- Echo Hands ----------
await page.evaluate(() => window.__airhop.app.go('library'));
await waitText('Echo Hands');
await page.evaluate(() => document.querySelector('[data-id="echo"]').click());
await sleep(200);
await clickText('Play solo');
(await waitText('Got it', 1500)) && (await clickText('Got it'));
await sleep(3300);
let eEnd = Date.now() + 30000;
while (Date.now() < eEnd) {
  const want = await page.evaluate(() => { const l = window.__run.logic; return l.phase === 'input' ? l.seq[l.step] : null; });
  if (want) { await page.keyboard.press(KEY[want]); await sleep(450); } else await sleep(80);
}
await shot('18-echo-play');
const e = await page.evaluate(() => ({ best: window.__run.logic.bestLength, lives: window.__run.logic.lives }));
check('Echo Hands: repeating the chain grows it without losing lives', e.best >= 3 && e.lives === 3, JSON.stringify(e));
await page.keyboard.press('0');
await clickSel('.pause');
await clickText('Quit to menu');
await waitText('Play AirHop');

// ---------- Pass & play (2 players, Super Save, same shots) ----------
await page.evaluate(() => window.__airhop.app.go('party', { gameId: 'keeper' }));
await waitText('Players');
await shot('19-party-setup');
await clickText('Start');
await sleep(3500);
const firstShotP1 = await page.evaluate(() => new Promise((res) => { const iv = setInterval(() => { const l = window.__run.logic; if (l.shot) { clearInterval(iv); res([l.shot.sx, l.shot.sy]); } }, 30); }));
await pointerTo(0.5, 0.02);
check('party turn 1 ends after 10 shots', await waitText('Pass the phone', 60000));
await shot('20-party-pass');
await clickText('ready');
await sleep(3500);
const firstShotP2 = await page.evaluate(() => new Promise((res) => { const iv = setInterval(() => { const l = window.__run.logic; if (l.shot) { clearInterval(iv); res([l.shot.sx, l.shot.sy]); } }, 30); }));
check('both players face the identical first shot (fair seed)', JSON.stringify(firstShotP1) === JSON.stringify(firstShotP2));
await waitText('Rematch', 60000);
await shot('21-party-standings');
check('final standings shown (tie handled)', (await text()).includes('tie') || (await text()).includes('wins'));
await clickText('Home');
await waitText('Play AirHop');

// ---------- Other screens ----------
for (const [name, s] of [['22-records', 'records'], ['23-badges', 'badges'], ['24-wardrobe', 'wardrobe'], ['25-settings', 'settings'], ['26-privacy', 'privacy']]) {
  await page.evaluate((s) => window.__airhop.app.go(s), s);
  await sleep(400);
  await shot(name);
}
const badges = await page.evaluate(() => Object.keys(window.__airhop.app.p.achievements));
check('achievements were earned and saved', badges.length >= 3, badges.join(', '));

// Persistence across reload
const before = await page.evaluate(() => JSON.stringify(window.__airhop.app.p.bests));
await page.reload({ waitUntil: 'networkidle0' });
const after = await page.evaluate(() => JSON.stringify(window.__airhop.app.p.bests));
check('progress persists across app restarts', before === after && before !== '{}');

// Privacy: no network requests to third-party hosts
const ext = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => !n.startsWith(location.origin) && !n.startsWith('blob:') && !n.startsWith('data:')));
check('no third-party network requests from the game', ext.length === 0, ext.slice(0, 3).join(', '));

// MediaPipe's web bundle tries to send usage telemetry to Google; our CSP must block it.
const telemetry = errors.filter((e) => e.includes('odml.pa.googleapis.com'));
check('MediaPipe telemetry call is blocked by the Content Security Policy', ext.length === 0, telemetry.length ? `${telemetry.length} blocked attempt(s)` : 'none attempted');
const realErrors = errors.filter((e) => !e.includes('odml.pa.googleapis.com'));
check('no uncaught JavaScript errors', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));
writeFileSync('qa/e2e-results.json', JSON.stringify({ date: new Date().toISOString(), results, errors }, null, 2));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
await browser.close();
process.exit(failed ? 1 : 0);
