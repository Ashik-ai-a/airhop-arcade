# Deliverable 3 — Technical Implementation Plan

## Stack comparison

Ratings are a judgement call (✓✓ strong, ✓ adequate, ✗ weak). They are not benchmarks.

| | **Capacitor + TypeScript + Canvas + MediaPipe Web** (chosen) | Unity + MediaPipe Unity Plugin | Flutter + Flame + native MediaPipe | React Native + VisionCamera | Native Kotlin + MediaPipe Tasks |
|---|---|---|---|---|---|
| Camera latency | ✓ getUserMedia in WebView | ✓✓ | ✓✓ | ✓✓ | ✓✓ best |
| CV integration | ✓✓ official Google web package | ✓ third-party plugin (community-maintained) | ✓ community plugins | ✓ frame-processor plugins | ✓✓ official |
| 2-D game performance | ✓ Canvas 2D is fine for these games | ✓✓ | ✓✓ | ✗ needs a game engine | ✓ needs a custom renderer |
| AdMob | ✓ community plugin (in use) | ✓✓ official | ✓✓ official | ✓ | ✓✓ official |
| Android / future iOS | ✓✓ / ✓✓ one codebase | ✓✓ / ✓✓ | ✓✓ / ✓✓ | ✓✓ / ✓✓ | ✓✓ / ✗ rewrite |
| Dev complexity | ✓✓ low | ✗ high (C#, plugin builds) | ✓ medium | ✓ medium | ✗ Android only |
| Testable in this environment | ✓✓ browser + headless Chrome + emulator | ✗ | ✗ | ✗ | ✗ |
| Long-term maintenance | ✓ | ✓ | ✓ | ✓ | ✓✓ |

**Decision.** Capacitor 8 + TypeScript + Vite + Canvas 2D + `@mediapipe/tasks-vision` Hand Landmarker, with `@capacitor-community/admob`. It ships Android now and iOS later from one codebase, and Google maintains the hand model officially.

**Key risk.** WebView inference speed on low-end Android. **Mitigation:** games depend only on the `HandSource` interface (`src/tracking/types.ts`). If device tests show WebView is too slow, write a native Capacitor plugin that wraps MediaPipe Tasks for Android (GPU delegate) and emits the same `HandSample`. **No game code changes.**

**Not a website wrapper.** The app bundles every asset (game code, fonts, a 7.8 MB model, the WASM runtime), works offline and uses native camera, ads and haptics.

## Architecture
```
src/
  core/          rng (seeded), One-Euro filter, math
  tracking/      HandSource interface · CameraHandSource (MediaPipe) · TouchHandSource
                 gestures (rule-based classifier + debounce) · calibration · TrackingEngine
  games/         types (GameLogic / GameRun / GameDef) · registry
    airhop/ keeper/ reflex/ echo/   logic.ts (pure, unit-tested) + index.ts (renderer)
    draw.ts      shared visuals: Pip mascot, gesture badges, camera background
  progress/      profile (versioned, migrated local save) · progression (records, badges, daily, skins)
  ads/           policy (frequency caps, age bands; pure) · config (test IDs / env IDs) · adService
  platform/      audio (synthesised Web Audio)
  ui/            menus · flow (permission, calibration, sign practice, intro) · play (runner, results, party)
```

**Data flow per frame:** `requestAnimationFrame` → `engine.update(now)` polls the source, which runs MediaPipe only when a new camera frame exists and throttles itself adaptively if inference is slow → One-Euro smoothing → calibration and sensitivity mapping → gesture debounce → `HandState` → `logic.update(dt, hand)` → `draw()`.

### Shared tracking engine
- **Position** is the palm centre (the mean of the wrist and four knuckles), so finger poses don't move the cursor. Coordinates are mirrored for the front camera.
- **Smoothing** uses a One-Euro filter with minCutoff 0.8 and β 1.0, chosen by a grid search (`tests/core.test.ts`). Compared with the initial guess it has lower jitter and reaches about 87% of a fast move within 100 ms at 30 Hz tracking. It must be re-tuned on real devices.
- **Gestures** use rule-based classification on 21 landmarks: a finger counts as extended when tip-to-wrist distance exceeds 1.2× PIP-to-wrist distance. The rule is scale- and position-invariant, and the thumb is ignored as unreliable. The gesture must hold for 120 ms to become stable. *Why not MediaPipe GestureRecognizer?* It has a larger model, and its fixed gesture set includes thumbs up/down, which a front camera reads unreliably. Our four signs are rules we can unit-test and tune. GestureRecognizer remains a drop-in alternative.
- **Lost tracking:** 250 ms bridge, then `present=false`. The runner pauses at 450 ms.
- **Performance telemetry:** render FPS, tracking Hz and model ms are measured separately and can be shown on screen (Settings → Show performance stats).

### Game structure
Each game has pure `logic.ts`: deterministic given a seed, no DOM, and it exposes `update / over / result / canContinue / continueRun / drainEvents / hud`. A separate renderer draws it. Difficulty is a function of *progress count* (gates, shots, cards), not time, so pass-and-play and daily challenges are identical for everyone.

### Data storage
A single versioned JSON profile in `localStorage`, which lives in the Android WebView's app-private storage and is wiped on uninstall. `migrate()` tolerates corrupt or partial saves, and Android cloud backup is disabled. A future move to `@capacitor/preferences` only needs a new `KV` implementation.

### Advertising integration
`AdService` has three implementations: AdMob (native), DevSim (browser development only, clearly labelled "simulated"), and Disabled (production web, or no IDs configured). Rewards are granted **only** on the SDK's `Rewarded` event. Frequency rules live in pure `ads/policy.ts`. Details are in `04-monetization.md`.

### Testing
- `npm test` runs 61 Vitest unit tests: game rules, reachability, fairness, tracking maths, gesture classifier, calibration, progression, persistence and ad policy.
- `node scripts/qa-e2e.mjs` runs 41 end-to-end checks in headless Chrome with a fake camera and the real model.
- See `05-testing-report.md`.

### Build and release
- **Web:** `npm run build` (typecheck + Vite).
- **Android:** `npx cap sync android` → Gradle (JDK 21, compile/target SDK 36, min SDK 24).
- A debug APK was built and launched on an Android emulator in this session.
- Release steps are in `06-setup-and-launch.md`.
