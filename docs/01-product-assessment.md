# Deliverable 1 — Product Assessment

**Research date:** 10 October 2026 · **Method:** web search of store listings, store-data aggregators and press. Store numbers move daily, so treat every figure below as a dated snapshot. Each figure is labelled **[V]** when it comes from an official store page or the publisher, **[A]** when it comes from a third-party aggregator (approximate), and **[H]** when it is our own design hypothesis.

---

## 1. Our understanding of the vision

AirHop Arcade is a **family arcade where your hand is the controller.** The phone sits on a table or is propped up. The front camera tracks one hand, and a small set of short, readable games turn that hand into something you steer with, point with, signal with or remember with. The product promise is "**no controller, no tutorial wall, playing in under 30 seconds**." The commercial goal is a free, ad-supported app whose ads never touch active gameplay.

The hard truth: **novelty is not retention.** Motion-control showcases historically get a burst of delight and then go quiet (see *1-2-Switch* below). For that reason we judge every game on whether it is still fun after the camera stops being impressive.

## 2. Competitive research

| Game | Category | Rating / volume (snapshot) | Core loop | Why replayed | Common complaints | Monetisation | Lesson for us |
|---|---|---|---|---|---|---|---|
| **Flappy Bird** (2014; relaunched by "Flappy Bird Foundation" 2025) | One-input obstacle | Original: ~4★ from 543k (iOS) / 228k (Android) reviews at removal **[V, press]**. Relaunch rating not found. | Tap to stay airborne through pipe gaps | Instant restart, "one more go", visible best score | Frustration (by design) | Ads | Instant restart and a single number to beat are enough. Our flagship borrows the **simplicity**, not the art or exact physics. |
| **Subway Surfers** | Endless runner | ~4.55–4.6★, ~41.6M reviews on Google Play **[A]** | Swipe to dodge, collect coins | Missions, characters, seasonal updates | "Ads show up way too often", expensive characters **[A]** | Ads + IAP cosmetics | Cosmetic unlocks plus missions drive return visits. Ad frequency is the #1 complaint. |
| **Crossy Road** | Endless hopper | ~4.70★, ~732k ratings (iOS, Aug 2026) **[A]**. 10M Android downloads in ~3 weeks at launch **[A, 2015 press]** | Tap to hop across lanes | Huge cosmetic roster | Ads frequent and disruptive **[A]** | Opt-in video for coins, cosmetic IAP. Reported $3M from Unity Ads in early 2015 **[V, GDC press]** | **Opt-in rewarded video + cosmetic-only IAP** is a proven, non-pay-to-win model. Our model copies the *principle*. |
| **Magic Tiles 3** | Rhythm tap | 4.6★, ~3.5M reviews, 500M+ downloads on Google Play **[V]** | Tap tiles to the beat | Song catalogue | "One of the most ad ridden games", ads after every attempt; taps not registering **[V, reviews]** | Ads + VIP subscription | Players punish **missed inputs** and **post-every-round ads**. Input reliability matters more than content volume. |
| **Geometry Dash Lite** | One-input rhythm platformer | ~4.4★, ~7.7M reviews on Google Play **[A]** | Tap to jump to music | Mastery, memorised levels | Lag putting music off-beat, jumps not registering **[A]** | Ads, upsell to full game | Latency kills rhythm games. This is a strong warning for a camera-based rhythm game. |
| **Fruit Ninja Classic+** | Swipe arcade | 4.6★, ~28k reviews (iOS US, Apple Arcade) **[A]** | Slice fruit, avoid bombs | 60-second bursts, combos | — (Arcade version has no ads) | Subscription (Arcade) | "Hit good things, avoid bad ones" is instantly readable at any age. That supports our *Bubble Burst* concept. |
| **Heads Up!** | Pass-and-play party | 4.8★, ~279k ratings (iOS, Feb 2026) **[A]** | Guess the word on a phone held to your forehead | Social laughter, new decks | Paid decks | Paid app + deck IAP | **One phone and several people is a proven format.** Pass-and-play needs no networking. |
| **Just Dance Now** | Motion party | ~3.9★ from ~1.2M reviews **[A]** | Phone-as-controller dance | Songs, social | Coin system, bugs. Companion app complaints about motion not registering / disconnects **[A]** | Coins / VIP | Motion games are judged on **tracking reliability**. Pay-gating play time hurts. |
| **1-2-Switch** (Nintendo, console) | Motion mini-games | OpenCritic 10th percentile **[V, OpenCritic]** | 28 micro-games | Party novelty | "Lose their appeal after the initial surprise", unclear instructions, thin depth **[V, reviews]** | Premium | **Biggest warning for us.** Many shallow motion gimmicks do not retain players. Fewer, deeper games win. |
| **Clap or Slap** | Camera/mic-controlled mobile | No meaningful traction found (Product Hunt: 0 upvotes) **[A]** | Air-slap monsters | — | — | — | Hand-tracking mobile games exist but **no breakout hit was found**. The niche is open but unproven. |

**Hand-tracking competitors on Google Play:** searches found only indie and jam prototypes, PC/VR titles and AR filters. We found **no established, well-reviewed mobile hand-tracking arcade platform**. We cannot verify that one does not exist, but there is no obvious category leader.

### Key findings

1. **Proven motivations** are instant restart, one visible number to beat, cosmetic collection and short sessions (Flappy, Crossy, Subway).
2. **The #1 recurring complaint across top casual games is ad frequency.** The #2 complaint is **inputs not registering** (Magic Tiles, Geometry Dash, Just Dance). Both are existential for a camera game, where input reliability is already the weak point.
3. **Motion novelty decays fast** (1-2-Switch). Every game needs a mastery curve, not just a gimmick.
4. **Pass-and-play on one phone works** (Heads Up!) and needs no servers.
5. **Rhythm is latency-critical.** Camera pipelines add latency, so rhythm is postponed until we have measured it on real devices.

### Biggest opportunity

A **trustworthy, family-safe "living-room arcade"** in which (a) the hand control *feels* reliable, (b) ads are visibly respectful (opt-in rewards, rare interstitials, none for children) and (c) one phone entertains a family through fair pass-and-play, with every player getting the same seeded course. Competitors are either polished-but-ad-heavy or camera-novel-but-shallow. **Polished, camera-native and respectful** is the gap. **[H]**

## 3. Game concepts (19)

| # | Concept | Objective (one line) | Replay hook |
|--:|---|---|---|
| 1 | **AirHop** | Raise and lower your hand to fly Pip through sky gates. | Best score, speed ramp, cosmetics |
| 2 | **Bubble Burst** | Touch bubbles with your hand; avoid thorn-balls. | Combos, 60-second bursts |
| 3 | **Super Save** | Move your glove to block penalty shots. | Survival streaks, pass-and-play shootout |
| 4 | **Catch & Sort** | Catch falling items and drop each on the correct side. | Rule changes, speed |
| 5 | **Reflex Rush** | Make the gesture on the card fast, and don't fall for red trap cards. | Reaction time, mastery of rule switches |
| 6 | **Echo Hands** | Watch a gesture sequence and repeat it. | Longer sequences, beat your record |
| 7 | **Palm Pong** | Move a paddle with your hand; return the ball. | AI difficulty, rallies |
| 8 | **Dodge the Chaos** | Steer through an open field of hazards. | Survival time |
| 9 | **Shape Shift** | Hold the pose that fits the approaching wall cut-out. | Faster walls, combos |
| 10 | **Hot Potato** | Party: perform the shown gesture before passing the "bomb". | Laughter, elimination |
| 11 | **Rhythm Hands** | Gestures on the beat. | Songs, accuracy |
| 12 | **Stack Tower** | Pinch to grab blocks and stack them high. | Physics tension |
| 13 | **Spell Spark** | Gestures cast shield or burst against waves. | Combos |
| 14 | **Two-Hand Glider** | Tilt a glider by raising one hand relative to the other. | Skill ceiling |
| 15 | **Finger Math** | Show the answer with your fingers. | Educational progression |
| 16 | **Mirror Match** | Copy a partner's or guide's movement. | Party |
| 17 | **RPS Showdown** | Rock-paper-scissors against the AI or a friend. | Short novelty |
| 18 | **Cooperative Escape** | Two players coordinate gestures to solve puzzles. | Co-op story |
| 19 | **Air Draw & Guess** | Draw in the air while others guess. | Party |

## 4. Weighted evaluation

Scores are **team estimates, not measurements**. Nobody has play-tested these on real devices yet, and Phase 1 exists to replace these guesses with data. You can reproduce the scores with `node scripts/score-concepts.mjs`.

| # | Concept | Family | Fun 25 | Replay 20 | Reliab. 15 | Ease 10 | Ages 10 | Feas. 10 | Monet. 5 | Distinct 5 | **Score /100** |
|--:|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| 1 | AirHop (hand-height flight) | steer-1D | 8 | 8 | 8 | 9 | 9 | 9 | 8 | 7 | **82.5** |
| 2 | Bubble Burst (pop targets, dodge bombs) | point-2D | 8 | 7 | 8 | 10 | 10 | 9 | 7 | 5 | **81.0** |
| 3 | Super Save (goalkeeper) | point-2D | 8 | 7 | 8 | 9 | 9 | 8 | 7 | 7 | **79.0** |
| 4 | Catch & Sort | point-2D | 6 | 6 | 8 | 9 | 9 | 9 | 6 | 4 | **71.0** |
| 5 | Reflex Rush | gesture-react | 7 | 7 | 6 | 8 | 7 | 8 | 7 | 7 | **70.5** |
| 6 | Echo Hands | gesture-memory | 6 | 7 | 6 | 8 | 9 | 9 | 6 | 6 | **70.0** |
| 7 | Palm Pong | point-1D | 6 | 6 | 8 | 9 | 8 | 8 | 6 | 5 | **69.5** |
| 8 | Dodge the Chaos | point-2D | 6 | 6 | 8 | 9 | 8 | 8 | 6 | 4 | **69.0** |
| 9 | Shape Shift | gesture-pose | 7 | 6 | 5 | 7 | 8 | 6 | 6 | 8 | **65.0** |
| 10 | Hot Potato | party | 6 | 5 | 6 | 8 | 8 | 8 | 5 | 6 | **63.5** |
| 11 | Rhythm Hands | rhythm | 7 | 7 | 5 | 6 | 7 | 5 | 6 | 7 | **63.5** |
| 12 | RPS Showdown | gesture | 5 | 4 | 7 | 10 | 9 | 10 | 4 | 3 | **63.5** |
| 13 | Stack Tower | pinch | 7 | 7 | 4 | 6 | 8 | 5 | 6 | 6 | **62.5** |
| 14 | Spell Spark | gesture-combo | 7 | 6 | 4 | 5 | 6 | 5 | 6 | 8 | **58.5** |
| 15 | Two-Hand Glider | two-hand | 6 | 6 | 5 | 5 | 6 | 6 | 6 | 8 | **58.5** |
| 16 | Finger Math | edu | 5 | 5 | 5 | 7 | 6 | 7 | 4 | 6 | **55.0** |
| 17 | Mirror Match | party | 5 | 5 | 5 | 6 | 7 | 6 | 5 | 7 | **55.0** |
| 18 | Cooperative Escape | coop | 6 | 4 | 4 | 5 | 7 | 4 | 4 | 8 | **51.0** |
| 19 | Air Draw & Guess | party | 6 | 5 | 3 | 5 | 7 | 4 | 4 | 6 | **50.5** |

**Evidence vs estimate.** The *Reliability* scores are grounded in how MediaPipe works. Palm-centre position is a stable output, rule-based finger counting is moderately reliable, pinch and multi-hand are less reliable and drawing is noisy. Even so, those scores are still estimates until we test on devices. *Fun* and *Replay* draw on the market evidence above: avoid-and-collect, short survival runs and simple memory loops are proven formats. The camera-specific numbers remain hypotheses.

**Proposed framework changes.**
- Add a **"Novelty decay"** penalty (−0 to −5). The 1-2-Switch evidence shows gimmicks that are fun once score well on "immediate fun" but badly in month two.
- Add a **portfolio rule**: launch at most one or two games per input family, so the library shows real variety. We applied this rule below.
- Treat the score as a **±5-point band**. A 2-point gap between concepts is not a meaningful difference.

## 5. Recommendations

**Flagship: AirHop (82.5).** It has the simplest possible mapping (hand height means character height) and uses the most reliable tracking signal, with a proven loop behind it.

**Launch library (4 games, 4 input families):**

| Game | Family | Why it earns its slot |
|---|---|---|
| **AirHop** | 1-D steering | Flagship. Proven "one more try" loop and the most reliable signal. |
| **Super Save** (79.0) | 2-D pointing | A discrete, readable event every 1–2 s. Football is globally familiar, and the **pass-and-play shootout** is a natural family mode. |
| **Reflex Rush** (70.5) | Gesture recognition + reaction | Proves the platform is more than "move your hand". Red trap cards add *thinking*, which slows novelty decay. |
| **Echo Hands** (70.0) | Gesture memory | Brain game that works for young children and grandparents. The pace is self-controlled, so it is very tolerant of tracking latency. |

*Why Super Save over Bubble Burst (81.0)?* The two scores sit inside our ±5 error band. Bubble-popping overlaps heavily with AR face and hand filters (low distinctiveness), whereas the shootout format gives a fair head-to-head structure for pass-and-play. Bubble Burst reuses the same 2-D pointer engine and is **first in the update queue**.

**Update 1 (in order):** Bubble Burst → Palm Pong (with a 2-player split-screen trial *if* two-hand tracking passes device testing) → Shape Shift → Hot Potato (party) → Catch & Sort.

**Postponed (need evidence first):** Rhythm Hands (latency must be measured on low-end devices first, and music needs licensing or original production), Stack Tower (pinch reliability), Two-Hand Glider (two-hand tracking), Mirror Match and Cooperative Escape (need simultaneous two-player tracking to be validated).

**Rejected for now:** Air Draw & Guess (air-drawn input is too noisy, so the frustration risk is high). RPS Showdown (an outcome you cannot master gives no replay). Finger Math (wrong product identity for launch, and child-education claims bring extra regulatory and marketing scrutiny). Spell Spark (too many gestures to memorise; its best idea, *gesture as action*, already lives in Reflex Rush). Dodge the Chaos (not distinct enough from AirHop and Bubble Burst).

**Multiplayer at launch:** **pass-and-play for 2–5 players in all four games**. Every player gets the *same seeded course*, so results are fair. Simultaneous two-hand play is not at launch; it is a Phase 5 experiment with a device-test gate (see the PRD). Five people tracked at once is not feasible with a front camera's field of view, and we will not pretend otherwise.

## 6. Key risks and mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Hand tracking in an Android WebView is too slow on low-end phones | **High** | Tracking is decoupled from rendering (render at display rate, track adaptively). Per-stage timing is shown in the on-screen performance overlay. The tracking engine sits behind an interface, so a native MediaPipe Capacitor plugin can replace it without touching games. Device testing is a Phase 1 gate. |
| Controls feel laggy or jittery | High | One-Euro filter (adaptive smoothing), adjustable sensitivity, calibrated-neutral mapping, a maximum-speed spring on characters. Values must be tuned on devices. |
| Novelty wears off (1-2-Switch pattern) | High | Mastery curves, daily seeded challenge, cosmetics, family pass-and-play. Measure D1/D7 before adding games. |
| Children's privacy and ad compliance (COPPA, GDPR-K, Play Families) | High | Neutral age screen. Under-13 users get child-directed ads (G rating) and **no interstitials**. No accounts. No camera data leaves the device. Analytics are local-only until reviewed. |
| Ad fatigue (the #1 genre complaint) | Medium | Rewarded ads are opt-in. Interstitials are capped (none in the first session, at most one every 4 rounds and 3 minutes, never mid-game). No banners. |
| Play "minimum functionality / webview" policy | Medium | All assets are bundled offline, the app works fully without network and is a native-shell game, not a website wrapper. |
| Gesture misclassification (fist vs point) | Medium | Only 4 high-contrast gestures, with hold-to-confirm stabilisation, and touch buttons as an accessibility alternative. |
| Revenue lower than hoped | Medium | Editable model with conservative/base/optimistic scenarios. No spending commitments until D7 retention is measured. |

## Sources

- Flappy Bird relaunch: [9to5Google](https://9to5google.com/2024/09/12/flappy-bird-android-2025-re-release/), [Siliconera](https://www.siliconera.com/flappy-bird-to-return-in-2025/), original review counts via [AOL](https://www.aol.com/flappy-bird-returning-2025-decade-225619053.html)
- Subway Surfers: [Kimola review analysis](https://kimola.com/reports/unlock-insights-with-the-subway-surfers-feedback-analysis-report-google-play-en-140346), [AppPricingLab](https://apppricinglab.com/compare/apple/512939461/6736600841)
- Crossy Road: [Marlvel reviews](https://marlvel.ai/apps/crossy-road/reviews), [PocketGamer.biz](https://www.pocketgamer.biz/news/60900/crossy-road-3-million-unity-ads/), [MobileDevMemo](https://mobiledevmemo.com/crossy-road-a-case-study-in-mobile-ad-monetization)
- Magic Tiles 3: [Google Play listing](https://play.google.com/store/apps/eventdetails/4829169580130604753), [Pixalate](https://www.pixalate.com/blog/app-review-series-magic-tiles-3)
- Geometry Dash Lite: [Grand-Screen](https://grand-screen.com/games/geometry-dash-lite/reviews/)
- Fruit Ninja Classic+: [AppFollow US](https://apps.appfollow.io/ios/fruit-ninja-classic/1552127102?country=us)
- Heads Up!: [AppPricingLab](https://apppricinglab.com/app/apple/623592465)
- Just Dance Now: [Marlvel](https://marlvel.ai/apps/com-ubisoft-dance-justdance), [BridgingApps](https://bridgingapps.org/bridgingapps-reviewed-app-just-dance-now/)
- 1-2-Switch: [GameSpot](https://gamespot.com/reviews/1-2-switch-review/1900-6416627/), [OpenCritic](https://opencritic.com/game/4001/-/reviews), [Digitally Downloaded](https://digitallydownloaded.net/2017/03/review-1-2-switch-nintendo-switch.html)
- Clap or Slap: [hunted.space](https://hunted.space/product/clap-or-slap)
