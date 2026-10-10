import { app, type RunLedger, type RunPlan } from '../app';
import { drawCameraBg, drawCameraPip } from '../games/draw';
import { gameById } from '../games/registry';
import type { GameEvent, GameRun } from '../games/types';
import { audio, haptic, type Sfx } from '../platform/audio';
import { engine } from '../tracking/engine';
import { el, esc, fitCanvas, toast } from './dom';
import { bindGesturePad, gesturePadHtml, startGame } from './flow';

/** Tracking must be missing this long before we pause (brief dropouts are bridged). */
const PAUSE_AFTER_LOST_MS = 450;
/** And present this long before we resume, so a flicker doesn't restart play. */
const RESUME_AFTER_MS = 350;

type RunState = 'countdown' | 'playing' | 'paused' | 'lost' | 'over' | 'results';

const SFX: Partial<Record<GameEvent['type'], Sfx>> = {
  pass: 'pass', spark: 'spark', crash: 'crash', save: 'save', goal: 'goal', good: 'good', bad: 'bad',
  show: 'show', yourTurn: 'go', roundClear: 'record', level: 'unlock', rule: 'tick',
};

app.register('play', (plan: RunPlan) => {
  const def = gameById(plan.gameId);
  const s = app.p.settings;
  const touch = engine.source?.kind === 'touch';
  const camera = engine.source?.kind === 'camera';
  const node = el(`<div class="screen play">
    <canvas class="game"></canvas>
    <div class="hud">
      <div class="score"><span class="sv">0</span><small class="sl"></small></div>
      <div class="spacer"></div>
      <div style="text-align:right"><div class="lives"></div><div class="extra small" style="font-weight:800"></div></div>
      <button class="btn btn-icon pause" aria-label="Pause">⏸</button>
    </div>
    ${camera ? '<div class="cam-dot">Camera on · stays on this phone</div>' : ''}
    ${s.showPerf ? '<div class="perf"></div>' : ''}
    ${touch && def.controls === 'gesture' ? gesturePadHtml() : ''}
    <div class="overlay clear ov"></div>
  </div>`);
  const canvas = node.querySelector<HTMLCanvasElement>('canvas')!;
  const ov = node.querySelector<HTMLElement>('.ov')!;
  const sv = node.querySelector<HTMLElement>('.sv')!;
  const sl = node.querySelector<HTMLElement>('.sl')!;
  const livesEl = node.querySelector<HTMLElement>('.lives')!;
  const extraEl = node.querySelector<HTMLElement>('.extra')!;
  const perfEl = node.querySelector<HTMLElement>('.perf');
  if (touch) {
    app.touch.attach(canvas);
    if (def.controls === 'gesture') bindGesturePad(node);
  }

  let run: GameRun = def.create({ seed: plan.seed, mode: plan.mode, assist: plan.assist });
  let ledger: RunLedger = app.newLedger(plan.gameId, plan.assist);
  const expose = () => { if (import.meta.env.DEV) Object.assign(window, { __run: run }); };
  expose();
  let state: RunState = 'countdown';
  let countdownEnd = 0;
  let presentSince = 0;
  let overAt = 0;
  let last = performance.now();
  let raf = 0;
  let time = 0;
  let lastHud = '';

  const setOverlay = (html: string, clear = false) => {
    ov.className = `overlay ${clear ? 'clear' : ''} ov`;
    ov.innerHTML = html;
  };

  const beginCountdown = (secs = 3) => {
    state = 'countdown';
    countdownEnd = performance.now() + secs * 1000;
  };
  beginCountdown(plan.party || plan.daily ? 3 : 3);
  audio.startMusic();

  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    const hand = engine.update(now);

    // ---- state machine ----
    if (state === 'countdown') {
      // In camera mode the countdown only runs while your hand is visible.
      if (camera && !hand.present) {
        countdownEnd = now + 3000;
        setOverlay(`<div class="count" style="font-size:3em">✋</div><h2>Show your hand</h2><p>Hold it up so the camera can see it</p>`);
      } else {
        const left = Math.ceil((countdownEnd - now) / 1000);
        if (left <= 0) {
          state = 'playing';
          setOverlay('', true);
          audio.play('go');
        } else if (ov.dataset.n !== String(left)) {
          ov.dataset.n = String(left);
          setOverlay(`<div class="count">${left}</div>`, true);
          audio.play('tick');
        }
      }
    } else if (state === 'playing') {
      if (camera && hand.lostForMs > PAUSE_AFTER_LOST_MS) {
        state = 'lost';
        presentSince = 0;
        app.store.bump('tracking_lost_pause');
        setOverlay(`<div style="font-size:3em">✋❓</div><h2>Can’t see your hand</h2>
          <p>Paused. Show your hand to keep going.</p><p class="small">Tips: more light · hand an arm’s length from the phone · keep it inside the picture</p>`);
      } else {
        run.logic.update(dt, hand);
        for (const e of run.logic.drainEvents()) onEvent(e);
        if (run.logic.over) {
          state = 'over';
          overAt = now;
          haptic(60);
        }
      }
    } else if (state === 'lost') {
      if (hand.present) {
        presentSince ||= now;
        if (now - presentSince > RESUME_AFTER_MS) {
          ov.dataset.n = '';
          beginCountdown(2);
        }
      } else presentSince = 0;
    } else if (state === 'over' && now - overAt > 700) {
      state = 'results';
      showResults();
    }

    // ---- render ----
    const { ctx, w, h } = fitCanvas(canvas);
    const camBg = camera && s.cameraBg && drawCameraBg(ctx, app.camera?.video, w, h, s.cameraDim);
    run.draw(ctx, w, h, hand, {
      cameraBg: !!camBg, charOpacity: s.charOpacity, highContrast: s.highContrast,
      reducedMotion: s.reducedMotion, skin: app.p.skin, time,
    });
    // Gesture games always show the player's own image somewhere for feedback.
    if (camera && def.controls === 'gesture' && !camBg) {
      const pw = Math.min(w, h) * 0.28;
      drawCameraPip(ctx, app.camera?.video, w - pw - 12, h - pw * 0.75 - 70, pw, pw * 0.75);
    }
    const hud = run.logic.hud();
    const key = JSON.stringify(hud);
    if (key !== lastHud) {
      lastHud = key;
      sv.textContent = String(hud.score);
      sl.textContent = hud.label;
      livesEl.textContent = hud.lives !== undefined ? '❤️'.repeat(Math.max(0, hud.lives)) + '🤍'.repeat(Math.max(0, (hud.maxLives ?? 0) - hud.lives)) : '';
      extraEl.textContent = hud.extra ?? '';
    }
    if (perfEl) {
      const st = engine.stats;
      perfEl.textContent = `render ${st.renderFps} fps\ntrack  ${st.trackHz} Hz\nmodel  ${st.detectMs.toFixed(1)} ms`;
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  function onEvent(e: GameEvent) {
    const sfx = SFX[e.type];
    if (sfx) audio.play(sfx);
    if (e.type === 'crash' || e.type === 'goal' || e.type === 'bad') haptic(40);
    if (e.type === 'rule' || e.type === 'level' || (e.type === 'save' && e.text && e.text !== 'Save!')) toast(node, e.text ?? '', e.type === 'rule' ? 2600 : 1200);
  }

  // ---- pause ----
  node.querySelector<HTMLButtonElement>('.pause')!.onclick = () => {
    if (state !== 'playing' && state !== 'countdown') return;
    state = 'paused';
    setOverlay(`<h2>Paused</h2><div class="stack" style="width:100%;max-width:340px">
      <button class="btn btn-big btn-wide resume">▶ Resume</button>
      <button class="btn btn-ghost btn-wide restart">↺ Restart</button>
      <button class="btn btn-ghost btn-wide quit">Quit to menu</button></div>`);
    ov.querySelector<HTMLButtonElement>('.resume')!.onclick = () => { ov.dataset.n = ''; beginCountdown(3); };
    ov.querySelector<HTMLButtonElement>('.restart')!.onclick = () => restart();
    ov.querySelector<HTMLButtonElement>('.quit')!.onclick = () => leave('home');
  };
  // Leaving the app (home button / incoming call) pauses instead of letting you crash.
  const onVis = () => { if (document.hidden && state === 'playing') node.querySelector<HTMLButtonElement>('.pause')!.click(); };
  document.addEventListener('visibilitychange', onVis);

  function restart() {
    app.store.bump('rematch');
    run = def.create({ seed: plan.mode === 'solo' ? (Math.random() * 2 ** 32) >>> 0 : plan.seed, mode: plan.mode, assist: plan.assist });
    ledger = app.newLedger(plan.gameId, plan.assist);
    expose();
    ov.dataset.n = '';
    beginCountdown(3);
  }

  async function leave(where: 'home' | 'library') {
    cancelAnimationFrame(raf);
    audio.stopMusic();
    app.stopInput(); // camera off as soon as you leave gameplay
    await app.maybeInterstitial(); // natural break only; never mid-game
    app.go(where);
  }

  // ---- results ----
  function showResults() {
    const res = run.logic.result();
    app.commitRun(plan, res, ledger);
    if (ledger.newRecord) audio.play('record');
    const best = app.p.bests[plan.gameId]?.[plan.assist ? 'assist' : 'std'] ?? res.score;
    const ach = ledger.newAchievements.map((id) => `<div class="badge-earned">🎖️ ${esc(app.achievementName(id))}</div>`).join('');
    const rewardedOk = app.ads.rewardedReady();
    const canCont = plan.mode === 'solo' && run.logic.canContinue && rewardedOk;
    const canDouble = plan.mode === 'solo' && plan.gameId === 'airhop' && res.sparks > 0 && !ledger.doubled && rewardedOk;
    if (canCont || canDouble) app.store.bump('rewarded_offered');

    if (plan.party) return showPartyTurnEnd(res.score);

    const daily = plan.daily;
    const dailyLine = daily
      ? ledger.dailyCompleted
        ? `<div class="badge-earned">✅ Daily challenge complete! +50 ✦</div>`
        : res.score >= daily.target ? `<div class="badge-earned">✅ Daily challenge already done today</div>`
          : `<p>Daily goal: ${esc(daily.text)} — you got ${res.score}. Try again!</p>` : '';
    setOverlay(`<div class="results stack" style="align-items:center;width:100%">
      ${ledger.newRecord ? '<div class="record">NEW RECORD!</div>' : ''}
      <div class="big">${res.score}</div>
      <div class="muted">${esc(def.scoreLabel)}${plan.mode === 'solo' ? ` · Best ${best}` : ''}${plan.assist ? ' · relaxed pace' : ''}</div>
      ${statsLine(plan.gameId, res.stats)}
      <div class="pill">✦ +${ledger.sparksAwarded} sparks</div>
      ${dailyLine}${ach}
      <div class="btns">
        <button class="btn btn-big btn-wide again">↺ Play again</button>
        ${canCont ? '<button class="btn btn-violet btn-wide btn-ad cont">▶ Continue this run</button>' : ''}
        ${canDouble ? `<button class="btn btn-teal btn-wide btn-ad dbl">Double sparks (+${res.sparks} ✦)</button>` : ''}
        <div class="row"><button class="btn btn-ghost lib" style="flex:1">Games</button><button class="btn btn-ghost home" style="flex:1">Home</button></div>
      </div>
      ${canCont || canDouble ? '<p class="small">Ad buttons are optional: watch a short video for the reward shown. Skipping is always fine.</p>' : ''}
    </div>`);
    ov.querySelector<HTMLButtonElement>('.again')!.onclick = () => restart();
    ov.querySelector<HTMLButtonElement>('.home')!.onclick = () => leave('home');
    ov.querySelector<HTMLButtonElement>('.lib')!.onclick = () => leave('library');
    ov.querySelector<HTMLButtonElement>('.cont')?.addEventListener('click', async (e) => {
      const b = e.currentTarget as HTMLButtonElement;
      b.disabled = true;
      const out = await app.ads.showRewarded();
      if (out.rewarded) {
        app.store.bump('rewarded_completed');
        run.logic.continueRun();
        ov.dataset.n = '';
        setOverlay('', true);
        beginCountdown(3);
      } else {
        app.store.bump(out.reason === 'closed-early' ? 'rewarded_closed_early' : 'rewarded_unavailable');
        b.disabled = false;
        toast(node, out.reason === 'closed-early' ? 'Ad closed early — no reward this time' : 'No ad available right now');
      }
      app.save();
    });
    ov.querySelector<HTMLButtonElement>('.dbl')?.addEventListener('click', async (e) => {
      const b = e.currentTarget as HTMLButtonElement;
      b.disabled = true;
      const out = await app.ads.showRewarded();
      if (out.rewarded && !ledger.doubled) {
        ledger.doubled = true;
        app.p.sparks += res.sparks;
        app.p.totalSparks += res.sparks;
        app.store.bump('rewarded_completed');
        audio.play('unlock');
        b.textContent = `✓ +${res.sparks} ✦ added`;
      } else {
        app.store.bump(out.reason === 'closed-early' ? 'rewarded_closed_early' : 'rewarded_unavailable');
        b.disabled = false;
        toast(node, out.reason === 'closed-early' ? 'Ad closed early — no reward this time' : 'No ad available right now');
      }
      app.save();
    });
  }

  // ---- pass-and-play ----
  function showPartyTurnEnd(score: number) {
    const party = plan.party!;
    party.players[party.index].score = score;
    const nextIdx = party.index + 1;
    const me = party.players[party.index];
    if (nextIdx < party.players.length) {
      const nx = party.players[nextIdx];
      setOverlay(`<div class="results stack" style="align-items:center">
        <h2>${esc(me.name)}</h2><div class="big">${score}</div><div class="muted">${esc(def.scoreLabel)}</div>
        <div class="card" style="margin-top:10px"><div style="font-size:2.5em">📱➡️</div><h2>Pass the phone to<br>${esc(nx.name)}</h2></div>
        <button class="btn btn-big btn-wide ready" style="max-width:360px">I’m ${esc(nx.name)} — ready!</button></div>`);
      ov.querySelector<HTMLButtonElement>('.ready')!.onclick = () => {
        cancelAnimationFrame(raf);
        app.go('play', { ...plan, party: { players: party.players, index: nextIdx } });
      };
      return;
    }
    // Final standings: ties share a place.
    const sorted = [...party.players].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    const top = sorted[0].score ?? 0;
    const winners = sorted.filter((p) => (p.score ?? 0) === top);
    const medal = ['🥇', '🥈', '🥉', '4.', '5.'];
    let place = 0;
    const rows = sorted.map((p, i) => {
      if (i > 0 && (p.score ?? 0) < (sorted[i - 1].score ?? 0)) place = i;
      return `<div class="card row"><b style="width:2em">${medal[place]}</b><b style="flex:1;text-align:left">${esc(p.name)}</b><b>${p.score}</b></div>`;
    }).join('');
    setOverlay(`<div class="results stack" style="align-items:center;width:100%;max-width:400px">
      <h2>${winners.length > 1 ? 'It’s a tie!' : `${esc(winners[0].name)} wins!`}</h2>
      <div class="stack" style="width:100%">${rows}</div>
      <button class="btn btn-big btn-wide rematch">↺ Rematch (new course)</button>
      <div class="row" style="width:100%"><button class="btn btn-ghost lib" style="flex:1">Games</button><button class="btn btn-ghost home" style="flex:1">Home</button></div></div>`);
    ov.querySelector<HTMLButtonElement>('.rematch')!.onclick = () => {
      cancelAnimationFrame(raf);
      app.store.bump('rematch');
      void startGame({ gameId: plan.gameId, mode: 'party', party: { players: party.players.map((p) => ({ name: p.name, score: null })), index: 0 } });
    };
    ov.querySelector<HTMLButtonElement>('.home')!.onclick = () => leave('home');
    ov.querySelector<HTMLButtonElement>('.lib')!.onclick = () => leave('library');
  }

  return {
    node,
    cleanup: () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      app.touch.detach();
    },
  };
});

function statsLine(gameId: string, st: Record<string, number>): string {
  const parts: string[] = [];
  if (gameId === 'airhop') parts.push(`✦ ${st.sparks} collected`);
  if (gameId === 'keeper') parts.push(`${st.saves}/${st.shots} saved`, `best streak ${st.bestStreak}`);
  if (gameId === 'reflex') parts.push(`${st.accuracy}% accurate`, st.fastestMs ? `fastest ${st.fastestMs} ms` : '');
  if (gameId === 'echo') parts.push(`${st.inputs} signs made`);
  return `<p class="small">${parts.filter(Boolean).map(esc).join(' · ')}</p>`;
}
