# Deliverable 2 — Product Requirements (v0.1)

## Target audience
- **Primary:** families playing together on one phone (parents 28–45 with children 6–12), and casual players aged 13–35 who want quick novelty-plus-skill sessions.
- **Secondary:** grandparents and older adults. Gesture memory and the relaxed pace suit low-dexterity play.
- **Audience classification:** *mixed audience, including children.* This triggers Google Play Families requirements: a neutral age screen, child-directed ad treatment for under-13 users and unknown ages, and Families-compliant ad SDKs.

## Value proposition
> "Your hand is the controller. Prop up your phone and play in 30 seconds. No controller, no account, nothing recorded."

## Core loops
| Loop | Length | What brings players back |
|---|---|---|
| **Round** | 30 s – 3 min | Instant "Play again", a visible score and best, a new record banner |
| **Session** | 5–15 min | Try every game, chase badges, earn sparks ✦ |
| **Day** | 1 visit | Daily challenge: the same seeded challenge for everyone, worth +50 ✦ |
| **Long term** | weeks | Unlock Pip's looks, mastery of later difficulty levels, family pass-and-play nights |

## Launch library (implemented)
| Game | Input | Solo format | Party format (2–5, pass & play) |
|---|---|---|---|
| **AirHop** (flagship) | Hand height | Endless gates; speed ramps up and gaps shrink | Same seeded course; most gates wins |
| **Super Save** | Hand position (2-D) | Survival, 3 goals conceded ends it; curve, dip and fake shots unlock | 10 identical shots each |
| **Reflex Rush** | Hand signs | 3 hearts; trap cards from level 2, opposite cards from level 3 | 20 identical cards each |
| **Echo Hands** | Hand-sign memory | 3 hearts; the chain grows by one each round | Identical chain; longest wins |

Only 4 hand signs are used anywhere: ✋ open hand, ✊ fist, ☝️ one finger, ✌️ two fingers. Each is shown with an emoji, a colour **and** a shape, so colour-blind players can tell them apart.

## User interface (implemented)
Splash → neutral age screen (first launch only) → **Home** (big "Play AirHop", daily challenge, Games / Records / Badges / Pip's looks, settings) → game sheet (how to play, Solo or Pass & play) → camera explainer (first time) → calibration (position games, first time) → hand-sign practice (gesture games, first time) → 3-step intro (first time per game) → countdown → play → results (Play again first, then optional reward ads, then Games/Home).

## Camera experience
- The camera starts **only** inside a game flow and stops on leaving it. The HUD shows a "Camera on" pill.
- **Camera mode** shows the live image behind the game with adjustable dimming. **Arcade mode** shows a clean illustrated background. The **character opacity** setting applies on top of either.
- Obstacles always have thick dark outlines and solid fills, and an optional **high-contrast mode** is available.
- Tracking loss: brief dropouts (under 250 ms) are bridged by holding the last position. After 450 ms the game pauses with plain-language tips, and once the hand has been back for 350 ms a 2-second countdown resumes play.
- Calibration covers a comfortable centre, top and bottom reach. Sensitivity runs 0.6–1.6×, and the control style is either comfy-zone (relative) or whole-camera (absolute).
- **Touch mode** is a full alternative input for accessibility and for players who decline the camera.

## Multiplayer
- **Launch:** pass-and-play for 2–5 players in every game, with identical seeds per player so it's fair. Ties share a place.
- **Not at launch:** simultaneous two-hand play in one camera view, which needs on-device validation of hand-to-player assignment. Five simultaneous players is ruled out: the front camera's field of view and hand occlusion make it unreliable.
- **Online play:** not planned until retention data justifies the server cost, moderation and privacy work.

## Monetization (summary, see `04-monetization.md`)
Opt-in rewarded ads (continue a run once, double sparks) and rare, capped interstitials at natural breaks for players 13+ only. **No banners, no ads during play, no interstitials for children.**

## Privacy (summary, see `PRIVACY-POLICY-DRAFT.md`)
On-device processing only, no recording, no accounts, no microphone. Only the age *band* is stored, local-only metrics, and a "delete all my data" option.

## Success metrics
| Metric | Phase-1 target (hypothesis) |
|---|---|
| Players who start a first game | ≥ 85% of installs |
| First round completed | ≥ 75% of starters |
| Sessions interrupted by tracking loss | ≤ 10% |
| Rounds per session | ≥ 4 |
| Voluntary rematch rate | ≥ 50% of results screens |
| D1 / D7 retention | ≥ 30% / ≥ 10% (casual-game hypothesis, not a benchmark) |
| Rewarded opt-in | 5–12% of results screens |
| Ad-related session abandonment | < 3% |

The app already records most of these **locally** (Settings → Your data). Aggregate collection would need a privacy-reviewed analytics SDK; see the roadmap.
