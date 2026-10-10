# Deliverable 8 — Commercial Roadmap

Durations are planning estimates for a 1–2 person team, not commitments. Each phase has a **gate**: don't start the next phase until its success criteria are met.

## Phase 1 — Validate the core gameplay and camera controls (≈ 3–5 weeks)
- **Objective:** prove that hand control feels good on real phones.
- **Work:**
  - Device lab: 1 low-end, 2 mid-range and 1 flagship Android phone.
  - Measure model ms, tracking Hz and fps.
  - Tune the One-Euro filter, gesture thresholds and difficulty curves.
  - A/B absolute vs calibrated mapping.
  - Run 15–20 moderated playtests (kids, adults, 60+).
  - If WebView inference is above ~35 ms on mid-range devices, build the native MediaPipe Capacitor plugin behind `HandSource`.
- **Success criteria:**
  - Tracking ≥ 20 Hz on mid-range devices.
  - Fewer than 10% of rounds paused by tracking loss.
  - ≥ 70% of testers finish a first round without help.
  - At least 3 of the 4 games are rated "would play again" by more than half of testers.
- **Risks:** WebView performance (mitigation: native plugin); gesture misreads for children's hands (mitigation: tune thresholds, keep only 4 signs).

## Phase 2 — Release a small, polished library (≈ 4–6 weeks)
- **Objective:** a public Android release with the 4 launch games.
- **Work:**
  - Branded icon and splash, real art pass, original music, an onboarding video.
  - Store listing and video.
  - Privacy policy reviewed and hosted.
  - Closed test track, then production.
  - **Privacy-reviewed aggregate analytics.** Either a self-hosted, cookieless endpoint or a vetted SDK that is disabled for child-directed users. Collect only the event counters already defined locally, with no camera data.
- **Success criteria:** crash-free sessions ≥ 99.5%, store rating ≥ 4.2, D1 ≥ 30%, D7 ≥ 10% (hypotheses to validate).
- **Risks:** "novelty only" reviews (mitigation: daily challenge plus mastery levels); onboarding drop-off at camera permission (mitigation: the touch fallback, and the explainer copy A/B tested).

## Phase 3 — Careful advertising, measured retention (≈ 4 weeks + ongoing)
- **Objective:** turn on production ads without hurting retention.
- **Work:**
  - Create the AdMob account and IDs, `app-ads.txt` and the UMP consent setup.
  - Start with **rewarded only** for two weeks, then add interstitials for 13+ at the current caps.
  - A/B the caps: 4 vs 3 rounds.
- **Success criteria:**
  - Ad-related abandonment < 3%.
  - D7 not lower than the no-interstitial cohort, beyond noise.
  - Rewarded opt-in ≥ 5%.
  - ARPDAU measured, not assumed.
- **Risks:** Families policy rejections (mitigation: the compliance design in `04-monetization.md`, re-checked before submission); low eCPM from non-personalised ads (an accepted trade-off).

## Phase 4 — Expand the catalogue from player behaviour (≈ 6–10 weeks)
- **Objective:** add games players actually want.
- **Work:**
  - Next games in order: **Bubble Burst → Palm Pong → Shape Shift → Hot Potato (party) → Catch & Sort.**
  - Use play data: if Super Save has the highest rematch rate, more 2-D pointing games come first; if Echo dominates family sessions, more memory games.
  - Seasonal daily-challenge themes; more looks for Pip.
  - Optional **"Remove ads"** purchase.
- **Success criteria:** each new game reaches ≥ 60% of the flagship's rematch rate within 2 weeks, or it gets reworked or removed.
- **Risks:** library bloat (mitigation: the kill rule above).

## Phase 5 — Multiplayer, new categories, purchases, platforms (≈ 3+ months)
- **Objective:** grow reach and depth.
- **Work:**
  - **Simultaneous 2-player** prototype (Palm Pong / Mirror Match). Gate it on a device test: ≥ 95% correct hand-to-player assignment over 10 minutes.
  - iOS release.
  - Optional cosmetic packs.
  - Evaluate Rhythm Hands with original music *only if* end-to-end latency is ≤ 80 ms on mid-range devices.
  - Online leaderboards only if demand is shown, with anti-cheat and moderation, and no free-text names for children.
- **Success criteria:** iOS D7 ≥ Android D7; any multiplayer mode reaches ≥ 15% of sessions.
- **Risks:** server cost and moderation (mitigation: stay offline-first); two-hand tracking reliability (mitigation: the device-test gate).

## Postponed / rejected (from the assessment)
- **Postponed:** Rhythm Hands, Stack Tower, Two-Hand Glider, Mirror Match, Cooperative Escape.
- **Rejected:** Air Draw & Guess, RPS Showdown, Finger Math, Spell Spark, Dodge the Chaos.

The reasons are in `01-product-assessment.md`.
