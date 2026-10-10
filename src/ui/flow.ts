import { app, type PartyState, type RunPlan } from '../app';
import { drawCameraBg, drawGestureBadge, drawPip } from '../games/draw';
import { gameById } from '../games/registry';
import type { GameId, PlayMode } from '../games/types';
import { audio } from '../platform/audio';
import type { DailyChallenge } from '../progress/progression';
import { randomSeed } from '../core/rng';
import { computeCalibration } from '../tracking/calibration';
import { CameraError } from '../tracking/cameraSource';
import { engine } from '../tracking/engine';
import { GESTURE_LABEL } from '../tracking/gestures';
import { GESTURES, type HandState } from '../tracking/types';
import { el, esc, fitCanvas } from './dom';

export interface StartRequest {
  gameId: GameId;
  mode: PlayMode;
  daily?: DailyChallenge;
  party?: PartyState;
  seed?: number;
}

/**
 * Entry point for every game. Walks only the steps that are still needed:
 * camera explainer -> camera start -> calibration (position games, first
 * time) -> hand-sign practice (gesture games, first time) -> quick intro.
 */
export async function startGame(req: StartRequest): Promise<void> {
  audio.unlock();
  const p = app.p;
  const def = gameById(req.gameId);
  const plan: RunPlan = {
    gameId: req.gameId,
    mode: req.mode,
    seed: req.seed ?? req.daily?.seed ?? randomSeed(),
    assist: p.settings.assist,
    daily: req.daily,
    party: req.party,
  };
  if (!app.store.profile.metrics.first_game_started) app.store.bump('first_game_started');
  app.store.bump('game_started');

  if (p.settings.inputMode === 'camera' && !app.cameraActive) {
    const ok = await cameraGate();
    if (!ok) return; // user went back or chose touch (startGame re-invoked)
  } else {
    await app.startInput();
  }
  if (p.settings.inputMode === 'camera' && def.controls === 'position' && !p.calibration.calibrated) {
    await new Promise<void>((res) => app.go('calibrate', { next: res, firstTime: true }));
  }
  if (def.controls === 'gesture' && !p.gestureCheckDone) {
    await new Promise<void>((res) => app.go('gesturecheck', { next: res, firstTime: true }));
  }
  if (!p.seenIntro[req.gameId]) {
    await new Promise<void>((res) => app.go('intro', { gameId: req.gameId, next: res }));
    p.seenIntro[req.gameId] = true;
    app.save();
  }
  app.go('play', plan);

  /** Explain, then ask for the camera. Resolves true when the camera runs. */
  function cameraGate(): Promise<boolean> {
    return new Promise((resolve) => {
      app.go('camera-permission', {
        onReady: () => resolve(true),
        onTouch: () => {
          p.settings.inputMode = 'touch';
          app.store.bump('touch_mode_chosen');
          app.save();
          app.applySettings();
          resolve(false);
          void startGame(req);
        },
        onBack: () => { resolve(false); app.go('home'); },
      });
    });
  }
}

/** Opens calibration / sign practice from Settings, starting input first and
 *  switching the camera off again afterwards. */
export async function openInputTool(screen: 'calibrate' | 'gesturecheck', back: () => void): Promise<void> {
  const done = () => { app.stopInput(); back(); };
  if (app.p.settings.inputMode === 'camera' && !app.cameraActive) {
    app.go('camera-permission', {
      onReady: () => app.go(screen, { next: done }),
      onTouch: () => { app.p.settings.inputMode = 'touch'; app.save(); app.applySettings(); void openInputTool(screen, back); },
      onBack: back,
    });
    return;
  }
  await app.startInput();
  app.go(screen, { next: done });
}

// ---------------- Camera permission explainer ----------------
app.register('camera-permission', ({ onReady, onTouch, onBack }: { onReady: () => void; onTouch: () => void; onBack: () => void }) => {
  const node = el(`<div class="screen center"><div class="stack" style="max-width:440px;align-items:center">
    <div style="font-size:4em">📷✋</div>
    <h2>Your hand is the controller</h2>
    <p>AirHop uses your front camera to see your hand.</p>
    <div class="card stack" style="text-align:left">
      <div>✅ The picture is processed <b>on this phone only</b></div>
      <div>✅ Never recorded, saved or uploaded</div>
      <div>✅ No microphone, no face recognition</div>
      <div>✅ Camera turns off when you leave the game</div>
    </div>
    <p class="small">Tip: prop your phone up about an arm’s length away, in a well-lit spot.</p>
    <button class="btn btn-big btn-wide go">Turn on camera</button>
    <button class="btn btn-ghost btn-wide touch">Play with touch instead</button>
    <button class="btn btn-ghost back">Back</button>
    <p class="small err" style="color:var(--coral)"></p>
  </div></div>`);
  const go = node.querySelector<HTMLButtonElement>('.go')!;
  const err = node.querySelector<HTMLElement>('.err')!;
  go.onclick = async () => {
    go.disabled = true;
    go.textContent = 'Starting camera…';
    try {
      await app.startInput();
      onReady();
    } catch (e) {
      const kind = e instanceof CameraError ? e.kind : 'unknown';
      app.store.bump(`camera_error_${kind}`);
      app.save();
      err.innerHTML = {
        denied: 'Camera access is blocked. To allow it: Settings → Apps → AirHop Arcade → Permissions → Camera. Or play with touch.',
        'no-camera': 'We couldn’t find a front camera. You can still play with touch.',
        unsupported: 'This device can’t share its camera with the game. You can still play with touch.',
        model: 'The hand-tracking model couldn’t start on this device. You can still play with touch.',
        unknown: 'The camera couldn’t start. Close other apps using the camera and try again, or play with touch.',
      }[kind];
      go.disabled = false;
      go.textContent = 'Try again';
    }
  };
  node.querySelector<HTMLButtonElement>('.touch')!.onclick = onTouch;
  node.querySelector<HTMLButtonElement>('.back')!.onclick = () => { app.stopInput(); onBack(); };
  return { node };
});

// ---------------- Shared camera view helper ----------------
/** Live camera with hand skeleton drawn on top; returns a stop() function. */
function cameraView(
  canvas: HTMLCanvasElement,
  each: (hand: HandState, ctx: CanvasRenderingContext2D, w: number, h: number, now: number) => void,
): () => void {
  let raf = 0;
  if (engine.source?.kind === 'touch') app.touch.attach(canvas);
  const loop = (now: number) => {
    const hand = engine.update(now);
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.fillStyle = '#14163a';
    ctx.fillRect(0, 0, w, h);
    if (engine.source?.kind === 'camera') drawCameraBg(ctx, app.camera?.video, w, h, 0.25);
    if (hand.landmarks && engine.source?.kind === 'camera') drawSkeleton(ctx, hand, w, h, app.camera!.video);
    each(hand, ctx, w, h, now);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); app.touch.detach(); };
}

const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

/** Maps display-space landmarks through the same "cover" crop used for the background. */
function coverMap(video: HTMLVideoElement, w: number, h: number) {
  const vw = video.videoWidth || w;
  const vh = video.videoHeight || h;
  const s = Math.max(w / vw, h / vh);
  const ox = (w - vw * s) / 2;
  const oy = (h - vh * s) / 2;
  return (x: number, y: number) => ({ x: ox + x * vw * s, y: oy + y * vh * s });
}

function drawSkeleton(ctx: CanvasRenderingContext2D, hand: HandState, w: number, h: number, video: HTMLVideoElement): void {
  const lm = hand.landmarks!;
  const m = coverMap(video, w, h);
  ctx.strokeStyle = 'rgba(142,246,196,0.9)';
  ctx.lineWidth = 4;
  for (const [a, b] of BONES) {
    const pa = m(lm[a].x, lm[a].y);
    const pb = m(lm[b].x, lm[b].y);
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  const c = m(hand.dispX, hand.dispY);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(c.x, c.y, 10, 0, Math.PI * 2); ctx.fill();
}

/** Plain-language tracking hints for the most common problems. */
function trackingHint(hand: HandState): { ok: boolean; text: string } {
  if (engine.source?.kind !== 'camera') return { ok: true, text: '👆 Touch mode' };
  const b = app.camera?.brightness();
  if (b !== null && b !== undefined && b < 45) return { ok: false, text: '💡 Too dark — find more light' };
  if (!hand.present) return { ok: false, text: '✋ Show your open hand to the camera' };
  if (hand.size > 0.75) return { ok: false, text: '↔ Move your hand further away' };
  if (hand.size < 0.12) return { ok: false, text: '↔ Bring your hand a little closer' };
  return { ok: true, text: '✓ Hand found' };
}

// ---------------- Calibration ----------------
app.register('calibrate', ({ next, firstTime }: { next: () => void; firstTime?: boolean }) => {
  app.onboarding = !!firstTime;
  const node = el(`<div class="screen play cal">
    <canvas></canvas>
    <div class="pill status">…</div>
    <div class="card panel stack" style="background:rgba(20,22,58,0.9)">
      <h3 class="title">Let’s find your comfy zone</h3>
      <p class="hint">Hold your open hand in front of you, where it feels relaxed. Keep it still.</p>
      <div class="row"><button class="btn btn-ghost skip">${firstTime ? 'Skip' : 'Cancel'}</button><div class="spacer"></div><button class="btn redo" style="display:none">Redo</button><button class="btn btn-teal done" style="display:none">Let’s play!</button></div>
    </div></div>`);
  const status = node.querySelector<HTMLElement>('.status')!;
  const title = node.querySelector<HTMLElement>('.title')!;
  const hint = node.querySelector<HTMLElement>('.hint')!;
  const STEPS = [
    { t: 'Let’s find your comfy zone', h: 'Hold your open hand in front of you, where it feels relaxed. Keep it still.' },
    { t: 'Now reach up', h: 'Raise your hand as high as is comfortable — no stretching. Hold it there.' },
    { t: 'Now reach down', h: 'Lower your hand as far as is comfortable. Hold it there.' },
  ];
  let step = 0;
  const held: { x: number; y: number }[] = [];
  let buf: { t: number; x: number; y: number }[] = [];
  let holdStart = 0;
  let testing = false;
  let pipY = 0.5;

  const advance = () => {
    audio.play('good');
    step++;
    buf = [];
    holdStart = 0;
    if (step < STEPS.length) {
      title.textContent = STEPS[step].t;
      hint.textContent = STEPS[step].h;
      return;
    }
    const aspect = app.camera?.aspectHOverW ?? 0.75;
    app.p.calibration = computeCalibration(held[0], held[1], held[2], aspect);
    app.save();
    app.applySettings();
    testing = true;
    title.textContent = 'Try it!';
    hint.textContent = 'Move your hand up and down — Pip should follow your whole comfy range. Adjust Sensitivity in Settings anytime.';
    node.querySelector<HTMLElement>('.done')!.style.display = '';
    node.querySelector<HTMLElement>('.redo')!.style.display = '';
  };

  const stop = cameraView(node.querySelector('canvas')!, (hand, ctx, w, h, now) => {
    const hnt = trackingHint(hand);
    status.textContent = hnt.text;
    status.className = `pill status ${hnt.ok ? 'ok' : 'warn'}`;
    if (testing) {
      pipY += (hand.y - pipY) * 0.3;
      drawPip(ctx, w * 0.5, 30 + pipY * (h - 60), Math.min(w, h) * 0.06, { skin: app.p.skin, t: now / 1000 });
      return;
    }
    if (!hand.present || !hnt.ok) { buf = []; holdStart = 0; return; }
    buf.push({ t: now, x: hand.dispX, y: hand.dispY });
    buf = buf.filter((s) => now - s.t < 700);
    const xs = buf.map((s) => s.x);
    const ys = buf.map((s) => s.y);
    const still = buf.length > 5 && Math.max(...xs) - Math.min(...xs) < 0.04 && Math.max(...ys) - Math.min(...ys) < 0.04;
    const center = held[0];
    const valid = step === 0 || (step === 1 ? hand.dispY < center.y - 0.06 : hand.dispY > center.y + 0.06);
    if (still && valid) {
      holdStart ||= now;
      const prog = Math.min(1, (now - holdStart) / 900);
      const c = coverMap(app.camera!.video, w, h)(hand.dispX, hand.dispY);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 40, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
      if (prog >= 1) {
        const avg = { x: xs.reduce((a, b) => a + b, 0) / xs.length, y: ys.reduce((a, b) => a + b, 0) / ys.length };
        held[step] = avg;
        advance();
      }
    } else {
      holdStart = 0;
    }
  });
  node.querySelector<HTMLButtonElement>('.skip')!.onclick = () => { app.onboarding = false; next(); };
  node.querySelector<HTMLButtonElement>('.done')!.onclick = () => { app.onboarding = false; next(); };
  node.querySelector<HTMLButtonElement>('.redo')!.onclick = () => {
    step = -1; testing = false; held.length = 0;
    node.querySelector<HTMLElement>('.done')!.style.display = 'none';
    node.querySelector<HTMLElement>('.redo')!.style.display = 'none';
    advance();
  };
  if (engine.source?.kind !== 'camera') {
    // Calibration only applies to the camera.
    title.textContent = 'Calibration is for camera play';
    hint.textContent = 'You’re using touch controls, so there’s nothing to calibrate.';
    testing = true;
  }
  return { node, cleanup: stop };
});

// ---------------- Hand-sign practice (interactive tutorial) ----------------
app.register('gesturecheck', ({ next, firstTime }: { next: () => void; firstTime?: boolean }) => {
  app.onboarding = !!firstTime;
  const touch = engine.source?.kind === 'touch';
  const node = el(`<div class="screen play cal">
    <canvas></canvas>
    <div class="pill status">…</div>
    <div class="card panel stack" style="background:rgba(20,22,58,0.9)">
      <h3 class="title"></h3>
      <p class="hint"></p>
      <div class="row"><button class="btn btn-ghost skip">Skip</button><div class="spacer"></div><button class="btn btn-teal done" style="display:none">Done!</button></div>
    </div>
    ${touch ? gesturePadHtml() : ''}
  </div>`);
  if (touch) bindGesturePad(node);
  const title = node.querySelector<HTMLElement>('.title')!;
  const hint = node.querySelector<HTMLElement>('.hint')!;
  const status = node.querySelector<HTMLElement>('.status')!;
  const TIPS: Record<string, string> = {
    palm: 'Spread all your fingers, palm facing the phone.',
    fist: 'Close your hand into a fist, knuckles to the phone.',
    point: 'Point one finger straight up.',
    peace: 'Two fingers up, like a V.',
  };
  let i = 0;
  const show = () => {
    const g = GESTURES[i];
    title.textContent = `Make this sign: ${GESTURE_LABEL[g]}`;
    hint.textContent = touch ? 'Press and hold the matching button below.' : TIPS[g];
  };
  show();
  let finished = false;
  const stop = cameraView(node.querySelector('canvas')!, (hand, ctx, w, h) => {
    const hnt = trackingHint(hand);
    status.textContent = finished ? '✓ All four signs work!' : hnt.ok ? `I see: ${GESTURE_LABEL[hand.gesture]}` : hnt.text;
    status.className = `pill status ${hnt.ok ? 'ok' : 'warn'}`;
    if (finished) return;
    const target = GESTURES[i];
    drawGestureBadge(ctx, target, w / 2, h * 0.3, Math.min(w, h) * 0.32, 0.95);
    if (hand.gesture === target && hand.gestureHeldMs > 300) {
      audio.play('good');
      i++;
      if (i >= GESTURES.length) {
        finished = true;
        app.p.gestureCheckDone = true;
        app.save();
        title.textContent = 'Great — you’ve got all four!';
        hint.textContent = 'These are the only signs the games use.';
        node.querySelector<HTMLElement>('.done')!.style.display = '';
      } else show();
    }
  });
  const finish = () => { app.onboarding = false; next(); };
  node.querySelector<HTMLButtonElement>('.skip')!.onclick = () => { app.p.gestureCheckDone = true; app.save(); finish(); };
  node.querySelector<HTMLButtonElement>('.done')!.onclick = finish;
  return { node, cleanup: stop };
});

// ---------------- Intro (first play of each game) ----------------
app.register('intro', ({ gameId, next }: { gameId: GameId; next: () => void }) => {
  const g = gameById(gameId);
  const node = el(`<div class="screen center"><div class="stack" style="max-width:440px;width:100%">
    <h1>${esc(g.name)}</h1>
    <p>${esc(g.tagline)}</p>
    <div class="steps card">${g.steps.map((s) => `<div>${esc(s)}</div>`).join('')}</div>
    ${app.p.settings.inputMode === 'touch'
      ? `<p class="small">👆 Touch mode: ${g.controls === 'position' ? 'drag your finger where your hand would go' : 'press and hold the hand-sign buttons'}.</p>`
      : ''}
    <button class="btn btn-big btn-wide">▶ Got it, let’s go</button>
  </div></div>`);
  node.querySelector<HTMLButtonElement>('button')!.onclick = next;
  return { node };
});

// ---------------- Touch gesture pad (shared) ----------------
export function gesturePadHtml(): string {
  const em = { palm: '✋', fist: '✊', point: '☝️', peace: '✌️' };
  return `<div class="gesture-pad">${GESTURES.map((g) => `<button data-g="${g}" aria-label="${GESTURE_LABEL[g]}">${em[g]}</button>`).join('')}</div>`;
}

/** Press-and-hold semantics: holding a button = holding that hand sign. */
export function bindGesturePad(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>('.gesture-pad button').forEach((b) => {
    const down = (e: Event) => { e.preventDefault(); app.touch.gesture = b.dataset.g as never; b.classList.add('on'); };
    const up = () => { if (app.touch.gesture === b.dataset.g) app.touch.gesture = 'none'; b.classList.remove('on'); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
  });
}
