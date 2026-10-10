import { app } from '../app';
import { ageBandFromBirthYear } from '../ads/policy';
import { drawPip } from '../games/draw';
import { GAMES, gameById } from '../games/registry';
import type { GameDef, GameId } from '../games/types';
import { audio } from '../platform/audio';
import type { Settings } from '../progress/profile';
import {
  ACHIEVEMENTS, SKINS, canUnlockSkin, daysThisWeek, isDailyDone, skinById, unlockSkin,
} from '../progress/progression';
import { el, esc, fitCanvas, on, sheet, toast } from './dom';
import { openInputTool, startGame } from './flow';

const GAME_ICON: Record<GameId, string> = { airhop: '🪶', keeper: '🧤', reflex: '⚡', echo: '🔁' };

function animatePip(c: HTMLCanvasElement, skin: string, size = 0.32): () => void {
  let raf = 0;
  const loop = (t: number) => {
    const { ctx, w, h } = fitCanvas(c);
    ctx.clearRect(0, 0, w, h);
    const bob = app.p.settings.reducedMotion ? 0 : Math.sin(t / 400) * h * 0.06;
    drawPip(ctx, w / 2, h / 2 + bob, Math.min(w, h) * size, { skin, t: app.p.settings.reducedMotion ? 0 : t / 1000 });
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}

// ---------------- Splash ----------------
app.register('splash', () => {
  const node = el(`<div class="screen center splash">
    <img class="mark" src="./icon.svg" alt="" decoding="sync" />
    <div class="logo">AirHop<br><span>Arcade</span></div>
    <p class="tag">Your hand is the controller</p></div>`);
  const reduced = app.p.settings.reducedMotion;
  let done = false;
  const next = () => {
    if (done) return;
    done = true;
    node.classList.add('out'); // fade out, then switch (no hard cut)
    setTimeout(() => app.go(app.p.ageBand ? 'home' : 'age'), reduced ? 0 : 260);
  };
  const timer = setTimeout(next, reduced ? 600 : 1500);
  node.addEventListener('click', next);
  return { node, cleanup: () => clearTimeout(timer) };
});

// ---------------- Neutral age screen ----------------
// Free entry, nothing pre-filled, no hint about which answer unlocks what
// (Google Play Families "neutral age screen"). Only the age band is stored.
app.register('age', () => {
  app.onboarding = true;
  const node = el(`<div class="screen center"><div class="stack" style="max-width:420px;align-items:center">
    <h2>Before we start</h2>
    <p>What year were you born?</p>
    <input class="year" type="text" inputmode="numeric" maxlength="4" placeholder="YYYY" aria-label="Birth year" />
    <p class="small">We only use this to pick the right settings for you. Your birth year isn’t saved — just whether you’re a child, teen or adult.</p>
    <button class="btn btn-big btn-wide" disabled>Continue</button>
    <p class="small err" style="color:var(--coral)"></p>
  </div></div>`);
  const input = node.querySelector<HTMLInputElement>('input')!;
  const btn = node.querySelector<HTMLButtonElement>('button')!;
  const err = node.querySelector<HTMLElement>('.err')!;
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '');
    btn.disabled = input.value.length !== 4;
    err.textContent = '';
  });
  btn.onclick = () => {
    const band = ageBandFromBirthYear(Number(input.value));
    if (!band) { err.textContent = 'Please check the year.'; return; }
    app.p.ageBand = band;
    app.save();
    app.onboarding = false;
    void app.ads.init(band);
    app.go('home');
  };
  return { node };
});

// ---------------- Home ----------------
app.register('home', () => {
  const p = app.p;
  const daily = app.today();
  const done = isDailyDone(p, daily.date);
  const days = daysThisWeek(p);
  const node = el(`<div class="screen"><div class="wrap">
    <div class="topbar">
      <div class="logo" style="font-size:1.5em">AirHop <span>Arcade</span></div>
      <div class="spacer"></div>
      <span class="pill" title="Sparks">✦ ${p.sparks}</span>
      <button class="btn btn-icon" data-go="settings" aria-label="Settings">⚙</button>
    </div>
    <div class="home-hero">
      <canvas></canvas>
      <button class="btn btn-big btn-wide play-main" style="max-width:380px">▶ Play AirHop</button>
      <span class="small muted">Best: ${p.bests.airhop?.std ?? 0} gates</span>
    </div>
    <div class="card daily">
      <div class="grow">
        <div class="chip">${done ? '✓ Done today' : 'Daily challenge'}</div>
        <h3 style="margin-top:6px">${esc(gameById(daily.gameId).name)}: ${esc(daily.text)}</h3>
        <div class="row small muted" style="margin-top:4px">This week <span class="week">${Array.from({ length: 7 }, (_, i) => `<i class="${i < days ? 'on' : ''}"></i>`).join('')}</span></div>
      </div>
      <button class="btn ${done ? 'btn-ghost' : 'btn-teal'} daily-go">${done ? 'Again' : 'Go'}</button>
    </div>
    <div class="grid2" style="margin-top:12px">
      <button class="card tile" data-go="library"><span class="ico">🎮</span><b>Games</b><span class="small muted">${GAMES.length} games</span></button>
      <button class="card tile" data-go="records"><span class="ico">🏆</span><b>Records</b><span class="small muted">Your bests</span></button>
      <button class="card tile" data-go="badges"><span class="ico">🎖️</span><b>Badges</b><span class="small muted">${Object.keys(p.achievements).length}/${ACHIEVEMENTS.length}</span></button>
      <button class="card tile" data-go="wardrobe"><span class="ico">🎨</span><b>Pip’s looks</b><span class="small muted">${p.skins.length}/${SKINS.length} unlocked</span></button>
    </div>
  </div></div>`);
  node.querySelectorAll<HTMLButtonElement>('.tile').forEach((b) => (b.style.color = 'inherit'));
  on(node, '[data-go]', 'click', (_, t) => { audio.unlock(); audio.play('tap'); app.go(t.dataset.go!); });
  node.querySelector<HTMLButtonElement>('.play-main')!.onclick = () => startGame({ gameId: 'airhop', mode: 'solo' });
  node.querySelector<HTMLButtonElement>('.daily-go')!.onclick = () => startGame({ gameId: daily.gameId, mode: 'daily', daily });
  const stop = animatePip(node.querySelector('canvas')!, p.skin, 0.3);
  return { node, cleanup: stop };
});

// ---------------- Library ----------------
function modeChips(g: GameDef): string {
  return `<span class="chip">Solo</span><span class="chip">Pass &amp; play 2–5</span>
    <span class="chip">${g.controls === 'position' ? '✋ Hand position' : '✌️ Hand signs'}</span>`;
}

export function openGameSheet(g: GameDef): void {
  const best = app.p.bests[g.id]?.std ?? 0;
  const s = sheet(`
    <div class="row"><div class="gcard" style="--accent:${g.color};padding:0;cursor:default"><div class="gico">${GAME_ICON[g.id]}</div></div>
      <div><h2>${esc(g.name)}</h2><span class="small muted">Best: ${best} ${esc(g.scoreLabel)}</span></div></div>
    <p>${esc(g.tagline)}</p>
    <div class="steps">${g.steps.map((x) => `<div>${esc(x)}</div>`).join('')}</div>
    <button class="btn btn-big btn-wide solo">▶ Play solo</button>
    <button class="btn btn-ghost btn-wide party">👨‍👩‍👧 Pass &amp; play (2–5 players)</button>
    <p class="small" style="text-align:center">${esc(g.partyRule)}</p>`);
  s.root.querySelector<HTMLButtonElement>('.solo')!.onclick = () => { s.close(); startGame({ gameId: g.id, mode: 'solo' }); };
  s.root.querySelector<HTMLButtonElement>('.party')!.onclick = () => { s.close(); app.go('party', { gameId: g.id }); };
}

app.register('library', () => {
  const node = el(`<div class="screen"><div class="wrap">
    <div class="topbar"><button class="btn btn-icon back" aria-label="Back">‹</button><h2>Games</h2></div>
    <div class="stack">${GAMES.map((g) => `
      <div class="card gcard" style="--accent:${g.color}" data-id="${g.id}">
        <div class="gico">${GAME_ICON[g.id]}</div>
        <div class="gbody"><h3>${esc(g.name)}</h3><p class="small" style="margin:2px 0">${esc(g.tagline)}</p>
          <div class="chips">${modeChips(g)}</div></div>
      </div>`).join('')}
    </div>
    <p class="small muted" style="text-align:center;margin-top:16px">More games are coming — we only add a game once it’s really fun.</p>
  </div></div>`);
  node.querySelector<HTMLButtonElement>('.back')!.onclick = () => app.go('home');
  on(node, '.gcard', 'click', (_, t) => { audio.play('tap'); openGameSheet(gameById(t.dataset.id as GameId)); });
  return { node };
});

// ---------------- Party setup ----------------
app.register('party', ({ gameId }: { gameId: GameId }) => {
  const g = gameById(gameId);
  let n = 2;
  const node = el(`<div class="screen"><div class="wrap stack">
    <div class="topbar"><button class="btn btn-icon back" aria-label="Back">‹</button><h2>Pass &amp; play · ${esc(g.name)}</h2></div>
    <p>Take turns on this phone. Everyone gets exactly the same ${g.id === 'airhop' ? 'course' : 'challenge'}, so it’s fair.</p>
    <div class="card"><div class="row"><b style="flex:1">Players</b><div class="seg count">${[2, 3, 4, 5].map((k) => `<button data-n="${k}" class="${k === 2 ? 'on' : ''}">${k}</button>`).join('')}</div></div></div>
    <div class="card stack names"></div>
    <button class="btn btn-big btn-wide start">▶ Start</button>
  </div></div>`);
  const names = node.querySelector<HTMLElement>('.names')!;
  const renderNames = () => {
    const prev = [...names.querySelectorAll('input')].map((i) => i.value);
    names.innerHTML = Array.from({ length: n }, (_, i) =>
      `<input class="year" style="width:100%;font-size:1.2em;text-align:left" maxlength="14" placeholder="Player ${i + 1}" value="${esc(prev[i] ?? '')}" />`).join('');
  };
  renderNames();
  on(node, '.count button', 'click', (_, t) => {
    n = Number(t.dataset.n);
    node.querySelectorAll('.count button').forEach((b) => b.classList.toggle('on', b === t));
    renderNames();
  });
  node.querySelector<HTMLButtonElement>('.back')!.onclick = () => app.go('library');
  node.querySelector<HTMLButtonElement>('.start')!.onclick = () => {
    const players = [...names.querySelectorAll('input')].map((inp, i) => ({ name: inp.value.trim() || `Player ${i + 1}`, score: null }));
    startGame({ gameId, mode: 'party', party: { players, index: 0 } });
  };
  return { node };
});

// ---------------- Records ----------------
app.register('records', () => {
  const p = app.p;
  const node = el(`<div class="screen"><div class="wrap stack">
    <div class="topbar"><button class="btn btn-icon back" aria-label="Back">‹</button><h2>Records</h2></div>
    ${GAMES.map((g) => `<div class="card row"><div class="gcard" style="--accent:${g.color};padding:0;cursor:default"><div class="gico" style="width:48px;height:48px;font-size:1.5em">${GAME_ICON[g.id]}</div></div>
      <div style="flex:1"><h3>${esc(g.name)}</h3><span class="small muted">Played ${p.plays[g.id] ?? 0}×${p.bests[g.id]?.assist ? ` · Relaxed pace best ${p.bests[g.id]!.assist}` : ''}</span></div>
      <div style="text-align:right"><div style="font-size:1.8em;font-weight:800;color:var(--sun)">${p.bests[g.id]?.std ?? '–'}</div><span class="small muted">${esc(g.scoreLabel)}</span></div></div>`).join('')}
    <div class="card"><b>Daily challenges completed:</b> ${p.daily.completed.length}<br><span class="small muted">Total sparks earned: ${p.totalSparks}</span></div>
    <p class="small muted">Records are saved on this phone only. Relaxed-pace runs are listed separately so all records stay fair.</p>
  </div></div>`);
  node.querySelector<HTMLButtonElement>('.back')!.onclick = () => app.go('home');
  return { node };
});

// ---------------- Badges ----------------
app.register('badges', () => {
  const p = app.p;
  const node = el(`<div class="screen"><div class="wrap stack">
    <div class="topbar"><button class="btn btn-icon back" aria-label="Back">‹</button><h2>Badges</h2></div>
    ${ACHIEVEMENTS.map((a) => `<div class="card ach ${a.id in p.achievements ? '' : 'locked'}"><span class="medal">🎖️</span>
      <div><b>${esc(a.name)}</b><br><span class="small muted">${esc(a.desc)}</span></div></div>`).join('')}
  </div></div>`);
  node.querySelector<HTMLButtonElement>('.back')!.onclick = () => app.go('home');
  return { node };
});

// ---------------- Wardrobe ----------------
app.register('wardrobe', () => {
  const p = app.p;
  const node = el(`<div class="screen"><div class="wrap stack">
    <div class="topbar"><button class="btn btn-icon back" aria-label="Back">‹</button><h2>Pip’s looks</h2><span class="pill">✦ ${p.sparks}</span></div>
    <p>Earn sparks ✦ by playing any game. Looks are just for fun — they never change how a game plays.</p>
    <div class="grid2">${SKINS.map((s) => {
      const owned = p.skins.includes(s.id);
      const cond = s.cost !== undefined ? `✦ ${s.cost}` : `Badge: ${app.achievementName(s.achievement!)}`;
      return `<div class="card skin ${owned ? '' : 'locked'} ${p.skin === s.id ? 'equipped' : ''}" data-id="${s.id}">
        <canvas data-skin="${s.id}"></canvas><b>${esc(s.name)}</b>
        <span class="small muted">${p.skin === s.id ? 'Wearing' : owned ? 'Tap to wear' : esc(cond)}</span></div>`;
    }).join('')}</div>
  </div></div>`);
  node.querySelector<HTMLButtonElement>('.back')!.onclick = () => app.go('home');
  requestAnimationFrame(() => node.querySelectorAll<HTMLCanvasElement>('canvas').forEach((c) => {
    const { ctx, w, h } = fitCanvas(c);
    drawPip(ctx, w / 2, h / 2 + 4, Math.min(w, h) * 0.3, { skin: c.dataset.skin, flap: false });
  }));
  on(node, '.skin', 'click', (_, t) => {
    const s = skinById(t.dataset.id!);
    if (p.skins.includes(s.id)) { p.skin = s.id; app.save(); audio.play('tap'); app.go('wardrobe'); return; }
    if (canUnlockSkin(p, s) && unlockSkin(p, s)) { p.skin = s.id; app.save(); audio.play('unlock'); app.go('wardrobe'); return; }
    toast(node, s.cost !== undefined ? `Need ✦ ${s.cost - p.sparks} more` : `Earn the “${app.achievementName(s.achievement!)}” badge`);
  });
  return { node };
});

// ---------------- Settings ----------------
type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

app.register('settings', () => {
  const s = app.p.settings;
  const sw = (key: BoolKey, label: string, hint = '') =>
    `<label class="setting"><span class="lbl">${label}${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" class="switch" data-bool="${key}" ${s[key] ? 'checked' : ''}></label>`;
  const slider = (key: keyof Settings, label: string, min: number, max: number, step: number, hint = '') =>
    `<label class="setting"><span class="lbl">${label}${hint ? `<small>${hint}</small>` : ''}</span><input type="range" data-num="${key}" min="${min}" max="${max}" step="${step}" value="${s[key]}"></label>`;
  const seg = (key: keyof Settings, label: string, opts: [string, string][], hint = '') =>
    `<div class="setting"><span class="lbl">${label}${hint ? `<small>${hint}</small>` : ''}</span><div class="seg" data-seg="${key}">${opts.map(([v, t]) => `<button data-v="${v}" class="${s[key] === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
  const ageText = { child: 'Child-safe ads only (no full-screen ads)', teen: 'Teen: non-personalised, family-rated ads', adult: 'Non-personalised, family-rated ads' }[app.p.ageBand ?? 'child'];
  const node = el(`<div class="screen"><div class="wrap">
    <div class="topbar"><button class="btn btn-icon back" aria-label="Back">‹</button><h2>Settings</h2></div>
    <div class="section-title">Controls</div>
    <div class="card">
      ${seg('inputMode', 'Play with', [['camera', '📷 Camera'], ['touch', '👆 Touch']], 'Touch is an alternative if the camera isn’t right for you')}
      ${seg('mapping', 'Control style', [['calibrated', 'My comfy zone'], ['absolute', 'Whole camera']], 'Comfy zone uses your calibration')}
      ${slider('sensitivity', 'Sensitivity', 0.6, 1.6, 0.05, 'Higher = less hand movement needed')}
      <div class="setting"><span class="lbl">Calibrate hand range</span><button class="btn btn-ghost recal">Start</button></div>
      <div class="setting"><span class="lbl">Practise hand signs</span><button class="btn btn-ghost gcheck">Start</button></div>
    </div>
    <div class="section-title">Display</div>
    <div class="card">
      ${seg('cameraBg', 'Background', [['true', '📷 Camera mode'], ['false', '🌈 Arcade mode']], 'Camera mode shows you behind the game')}
      ${slider('cameraDim', 'Camera dimming', 0.15, 0.85, 0.05, 'More dimming = clearer obstacles')}
      ${slider('charOpacity', 'Character opacity', 0.4, 1, 0.05)}
      ${sw('highContrast', 'High contrast obstacles')}
      ${sw('reducedMotion', 'Reduce motion')}
      ${sw('largeText', 'Larger text')}
      ${sw('showPerf', 'Show performance stats', 'FPS, tracking rate and model time')}
    </div>
    <div class="section-title">Sound</div>
    <div class="card">${sw('sound', 'Sound effects')}${sw('music', 'Music')}${slider('volume', 'Volume', 0, 1, 0.05)}</div>
    <div class="section-title">Accessibility</div>
    <div class="card">${sw('assist', 'Relaxed pace', 'Slower games and longer timers. Records are kept separately.')}</div>
    <div class="section-title">Privacy &amp; ads</div>
    <div class="card">
      <div class="setting"><span class="lbl">How we use the camera<small>And what we never do</small></span><button class="btn btn-ghost" data-go="privacy">Read</button></div>
      <div class="setting"><span class="lbl">Ad setting<small>${esc(ageText)}</small></span></div>
      ${app.ads.kind === 'admob' && app.p.ageBand !== 'child' ? '<div class="setting"><span class="lbl">Ad privacy choices</span><button class="btn btn-ghost adprivacy">Open</button></div>' : ''}
      <div class="setting"><span class="lbl">Your data on this phone<small>See or delete everything we store</small></span><button class="btn btn-ghost mydata">View</button></div>
    </div>
    ${import.meta.env.DEV ? `<div class="section-title">Developer (dev builds only)</div><div class="card">${sw('devAdNoFill', 'Simulate “no ad available”')}<p class="small">Ad service: ${app.ads.kind}</p></div>` : ''}
    <p class="small muted" style="text-align:center;margin:18px 0">AirHop Arcade v${__APP_VERSION__}</p>
  </div></div>`);
  const commit = () => { app.save(); app.applySettings(); };
  node.querySelector<HTMLButtonElement>('.back')!.onclick = () => app.go('home');
  on(node, '[data-go]', 'click', (_, t) => app.go(t.dataset.go!));
  on(node, '[data-bool]', 'change', (_, t) => { (s as any)[t.dataset.bool!] = (t as HTMLInputElement).checked; commit(); });
  on(node, '[data-num]', 'input', (_, t) => { (s as any)[t.dataset.num!] = Number((t as HTMLInputElement).value); commit(); });
  on(node, '[data-seg] button', 'click', (_, t) => {
    const key = (t.parentElement as HTMLElement).dataset.seg as keyof Settings;
    const raw = t.dataset.v!;
    (s as any)[key] = raw === 'true' ? true : raw === 'false' ? false : raw;
    t.parentElement!.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === t));
    commit();
  });
  node.querySelector<HTMLButtonElement>('.recal')!.onclick = () => openInputTool('calibrate', () => app.go('settings'));
  node.querySelector<HTMLButtonElement>('.gcheck')!.onclick = () => openInputTool('gesturecheck', () => app.go('settings'));
  node.querySelector<HTMLButtonElement>('.adprivacy')?.addEventListener('click', () => app.ads.privacyOptions());
  node.querySelector<HTMLButtonElement>('.mydata')!.onclick = () => {
    const m = app.p.metrics;
    const sh = sheet(`<h2>Your data on this phone</h2>
      <p>Stored only on this device (never uploaded): settings, scores, badges, unlocked looks, your hand-range calibration, your age group (${esc(app.p.ageBand ?? 'not set')}) and these play counters:</p>
      <div class="card small" style="max-height:30vh;overflow:auto">${Object.keys(m).length ? Object.entries(m).map(([k, v]) => `${esc(k)}: ${v}`).join('<br>') : 'No counters yet.'}</div>
      <p class="small">Camera images are never stored anywhere.</p>
      <button class="btn btn-coral btn-wide wipe">Delete all my data</button>
      <button class="btn btn-ghost btn-wide closeit">Close</button>`);
    sh.root.querySelector<HTMLButtonElement>('.closeit')!.onclick = sh.close;
    sh.root.querySelector<HTMLButtonElement>('.wipe')!.onclick = (e) => {
      const b = e.currentTarget as HTMLButtonElement;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to delete everything'; return; }
      app.store.reset();
      sh.close();
      app.applySettings();
      app.go('splash');
    };
  };
  return { node };
});

// ---------------- Privacy ----------------
app.register('privacy', () => {
  const node = el(`<div class="screen"><div class="wrap stack">
    <div class="topbar"><button class="btn btn-icon back" aria-label="Back">‹</button><h2>Camera &amp; privacy</h2></div>
    <div class="card stack">
      <h3>📷 What the camera does</h3>
      <p>During camera games, your front camera’s picture goes straight into a hand-tracking model that runs <b>on this phone</b>. It finds 21 points on your hand — that’s all the games use.</p>
      <h3>🚫 What we never do</h3>
      <p>We never record video, take photos, save images, upload camera pictures, recognise faces or use the microphone. The camera switches off when you leave a game.</p>
      <h3>💾 What’s saved</h3>
      <p>Scores, settings, badges and your age group — on this phone only. No account needed. Deleting the app deletes it all, or use Settings → Your data.</p>
      <h3>📺 Ads</h3>
      <p>The free version shows optional reward videos and, for older players, an occasional full-screen ad <b>between</b> games — never during play. Ads come from Google AdMob, which receives device and usage information to deliver ads. For children we request child-safe, non-personalised ads only. See the full privacy policy for details.</p>
    </div>
  </div></div>`);
  node.querySelector<HTMLButtonElement>('.back')!.onclick = () => app.go('settings');
  return { node };
});
