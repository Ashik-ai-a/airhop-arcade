# AirHop Arcade

A family arcade where **your hand is the controller**. You prop up your phone, and the front camera tracks your hand on-device. Four original games are included:

| Game | Control | Objective |
|---|---|---|
| **AirHop** (flagship) | hand height | Fly Pip through the sky gates |
| **Super Save** | hand position | Move your glove to stop penalty shots |
| **Reflex Rush** | hand signs | Copy the card fast, but never copy a red card |
| **Echo Hands** | hand-sign memory | Repeat Pip's growing chain of signs |

Every game supports **solo** and **pass & play for 2–5 players**. Each player in pass & play gets the same seeded course, so it's fair. Touch controls are available as an accessibility alternative.

**Privacy:** camera frames are processed on the device by Google MediaPipe and are never recorded, stored or uploaded. There is no account and no microphone. A Content Security Policy blocks third-party network calls from the game.

## Quick start
```bash
npm install
npm run setup:assets   # bundles the MediaPipe runtime + hand model locally
npm run dev            # http://localhost:5173
npm test               # 61 unit tests
```
Android: `npm run android:sync && npm run android:open`. Full instructions: [docs/06-setup-and-launch.md](docs/06-setup-and-launch.md).

## Documentation
1. [Product assessment](docs/01-product-assessment.md): competitor research, 19 concepts, weighted scorecard, launch picks, risks
2. [Product requirements](docs/02-product-requirements.md)
3. [Technical plan](docs/03-technical-plan.md): stack comparison and architecture
4. [Monetization](docs/04-monetization.md): ad strategy, compliance, editable revenue model (`npm run revenue`)
5. [Testing report](docs/05-testing-report.md): what was and wasn't tested
6. [Setup & launch guide](docs/06-setup-and-launch.md)
7. [Roadmap](docs/07-roadmap.md)
8. [Privacy policy draft](docs/PRIVACY-POLICY-DRAFT.md): needs legal review

## Project layout
```
src/tracking   shared hand-tracking engine (camera/touch sources, smoothing, gestures, calibration)
src/games      one folder per game: pure logic.ts + renderer
src/progress   local save, records, badges, daily challenge, cosmetics
src/ads        frequency/age policy, AdMob + dev-simulation services
src/ui         screens, onboarding flow, gameplay runner
tests/         Vitest unit tests        scripts/qa-e2e.mjs   headless end-to-end QA
android/       Capacitor Android project
```

## Status
This is a working v0.1. It has passed automated tests and an Android emulator launch. **It has not yet been tested with a real hand on a real phone**; see the testing report for the device checklist. Ads use Google's sample IDs only, and no revenue is configured.
