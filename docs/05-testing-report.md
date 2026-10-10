# Deliverable 6 — Testing Report (10 October 2026)

## Summary
| Test layer | Result | Where |
|---|---|---|
| TypeScript strict typecheck | ✅ pass | `npm run typecheck` |
| Unit tests (Vitest) | ✅ **61 / 61** | `npm test` |
| End-to-end, headless Chrome, fake camera + real model | ✅ **41 / 41** | `node scripts/qa-e2e.mjs` → `qa/e2e-results.json`, screenshots in `qa/screens/` |
| Production web build | ✅ | `npm run build` |
| Android debug APK build | ✅ 23.6 MB | `android/app/build/outputs/apk/debug/app-debug.apk` |
| Android emulator (Pixel_10 AVD, API 37 system image) | ✅ installs, launches, age screen → home render correctly | `qa/android/*.png` |
| **Real hand on a real phone** | ❌ **not tested** | No physical device or real hand video was available |

## What the automated tests prove
**Game rules (unit):**
- Seeded courses, shots, cards and chains are identical per seed (fair pass-and-play).
- Every AirHop gate is reachable: the maximum gap shift is under 60% of Pip's possible travel between gates, in portrait, square and landscape.
- An autopilot hand scores many gates and survives, while a hand pinned at the top crashes. The warm-up is crash-free.
- One continue is allowed per solo run and none in party.
- Pip's speed is capped, so tracking jumps can't teleport him.
- Keeper: identical saves and goals logic, glove radius equal to the drawn circle, 3 lives, party ends at exactly 10 shots.
- Reflex: never asks for the gesture already held, traps from level 2, flips from level 3, a wrong sign must be held 350 ms (transitions forgiven), copying a trap costs a life.
- Echo: no consecutive duplicate signs, perfect play keeps all lives, a wrong sign replays the same chain, idling ends the game.

**Tracking (unit):** the four gestures classify correctly at different scales and positions; the debounce ignores 40 ms flickers; calibration maps the comfy reach to the screen edges; sensitivity and clamping work; the 250 ms dropout bridge works and the last position is held while briefly lost.

**Progression and ads (unit):** first score isn't a "record"; relaxed-pace bests are kept separately; badges are awarded once; the daily challenge is deterministic per date; days-this-week has no penalty; skin costs and badge gates work; corrupt saves recover; every interstitial rule is covered (natural break, first session, onboarding, children, unknown age, round and time caps); the age screen maps 12-or-13 to child; ad request flags are correct; dev builds use only Google sample IDs.

**End-to-end (headless Chrome 390×844):**
- **Flow:** neutral age screen with nothing pre-filled; only the band is stored; the camera is off on menus; the explainer appears before the permission request.
- **Camera pipeline:** the fake camera feeds the **real on-device model**; "show your hand" calibration appears; the countdown waits for a hand; leaving a game releases the camera stream.
- **Games:** all four games played by a scripted player.
- **Rewarded ads:** closing early gives no reward and the button stays retryable; watching gives the reward; continue is offered once; the run is counted once despite a continue.
- **Results and progress:** "Play again" restarts in under 10 ms; party mode gives identical first shots and final standings; badges are saved; progress persists across reload.
- **Network:** no third-party requests; no JS errors.

## Bugs found and fixed during testing
1. **One-Euro filter too laggy:** 78% of a fast move after 200 ms. Grid search → (0.8, 1.0): lower jitter *and* about 87% within 100 ms.
2. **Continue button stayed disabled** after an early-closed ad, so the player couldn't retry. Fixed.
3. **Portrait AirHop** had too little look-ahead. Horizontal scale now adapts to aspect ratio so reaction time is equal in portrait and landscape.
4. **Privacy finding:** the MediaPipe web bundle attempts telemetry to `odml.pa.googleapis.com`. The app's **Content Security Policy blocks it** (verified, 2 blocked attempts). The CSP must stay in place; this is documented in the privacy policy draft.
5. **The Ads SDK merged Privacy Sandbox permissions** (`ACCESS_ADSERVICES_*`) into the APK. Removed and verified with `aapt`.
6. Button font inheritance and the touch-mode intro text.
6b. **Real AdMob SDK on Android** initialised and loaded a Google *sample* rewarded ad (`onRewardedVideoAdLoaded` in logcat).
7. **Launch felt janky** (user report): a white WebView flash, a light system splash, the native splash closing before the app was ready, late font swap, and a 249 KB startup bundle. Fixes: dark window, WebView and Android 12 splash colours; the native splash is held until fonts load and the first frame paints, then cross-fades (300 ms); MediaPipe is lazy-loaded (startup JS is now **96 KB**); and the splash animation is staggered, transform/opacity-only and fades out instead of hard-cutting. Verified frame by frame on the emulator (`qa/android/launch-sequence.png`). On the emulator, the JS bundle now arrives about 1.1 s after launch instead of about 11 s.
8. **CSP vs Capacitor:** the bridge needs inline scripts, so script-src allows `'unsafe-inline'`. Remote script origins remain blocked.

## Measured performance (honest caveats)
| Environment | Model time / frame | Tracking rate | Render |
|---|---|---|---|
| Headless Chrome, **software GPU**, Windows laptop | 54–224 ms (varies across runs) | 18–20 Hz | 18–43 fps |

These numbers are **not representative of phones**. Headless Chrome uses SwiftShader software rendering, so the GPU delegate is effectively CPU emulation. **No phone measurement exists yet.** The adaptive throttle keeps rendering independent of inference (render fps stayed above tracking Hz in every run).

## Not yet tested (must be done on physical devices before release)
| # | Test | How |
|---|---|---|
| 1 | Real hand tracking accuracy and **perceived latency** on low/mid/high Android (e.g. Android Go device, Pixel 6a/7a class, flagship) | Settings → Show performance stats; record model ms, Hz and fps for 3 minutes per game |
| 2 | **Absolute vs calibrated control comfort** (the brief asks to decide by testing) | 10+ players, A/B, measure AirHop scores and ask which felt easier |
| 3 | Gesture classifier accuracy per sign in real lighting, both hands, different skin tones, kids' hands | Hand-sign practice screen; log misclassifications |
| 4 | Camera permission flow inside the Android WebView (grant, deny, "don't ask again") | Fresh install on a device |
| 5 | Real AdMob **test** ads: rewarded callback, interstitial frequency, no-fill behaviour, UMP consent form (debug geography EEA) | Device with test IDs; never click live ads |
| 6 | Heat and battery over 20 minutes of camera play | Android battery stats / thermal status |
| 7 | Phone angle changes mid-game → does recalibration feel needed? | Play test |
| 8 | Small screens (≤ 5.5″), tablets, landscape | Device lab or emulator skins |
| 9 | Network inspection on device (proxy) confirming only AdMob traffic, and no camera data | mitmproxy / Charles with the debug build |
| 10 | Two players' hands in view (not supported; confirm graceful behaviour) | Play test |

## Known limitations
- Brand icon + splash were generated from `assets/logo-mark.svg` (`node scripts/render-brand.mjs && npx capacitor-assets generate --android`) and checked in the emulator launcher. A professional designer pass is still recommended before launch.
- In-app gestures are limited to 4 signs; thumb-based signs are intentionally unsupported.
- Emulator camera input wasn't exercised (the emulated camera shows a virtual room, not a hand).
- The `com.airhoparcade.app` package ID is a placeholder; choose the final one before the first upload (it can't change afterwards).

## Reproducing
```
npm install && npm run setup:assets
npm test
npm run dev          # in one terminal
node scripts/qa-e2e.mjs   # in another (needs Chrome installed)
```
