# Deliverable 5 — Advertising: Strategy, Implementation, Revenue Model

## Strategy
| Format | Decision | Rules (enforced in code) |
|---|---|---|
| **Rewarded video** | ✅ Primary | Opt-in buttons on the results screen only, labelled `AD`, plus the note "Skipping is always fine". Rewards: **continue this run once** (solo only, never in party or daily, for fairness) and **double sparks** (AirHop). The reward is granted **only** on the SDK's `Rewarded` callback. Closing early gives no reward and says so, and the button can be retried. No cash, crypto or real-world value. |
| **Interstitial** | ✅ Rare, 13+ only | Only when *leaving* results or party standings for Home/Games, never on "Play again" and **never during gameplay**. None in a player's first session, in the first 2 minutes of a session, or during onboarding. At most one per 4 completed rounds **and** per 3 minutes. **Never for children or unknown age.** If an ad doesn't load, navigation continues immediately. |
| **Banner** | ❌ Not used | Small screens and a hand-controlled UI make accidental taps likely, revenue is low, and banners hurt the brand. Revisit only with evidence. |
| **App-open ads** | ❌ Not used | The brief rules out ads on launch. |

Logic: `src/ads/policy.ts` (unit-tested), `src/ads/adService.ts`, `src/ui/play.ts`.

## Compliance design (Google Play Families + AdMob)
- **Mixed audience including children**, so we use a **neutral age screen** on first launch: free-entry birth year, nothing pre-filled, no hint about which answer unlocks what. Only the band (child/teen/adult) is stored, and 12-or-13 ambiguity resolves to *child*.
- **Child or unknown age:** `tagForChildDirectedTreatment=true`, `tagForUnderAgeOfConsent=true`, `maxAdContentRating=G`, non-personalised, rewarded ads only.
- **Teens:** TFUA=true, G rating, non-personalised.
- **Adults:** G rating, non-personalised by default. The Google UMP consent form is shown where required (EEA/UK), and "Ad privacy choices" in Settings re-opens it.
- **Android manifest:** the `AD_ID` permission and the Privacy Sandbox `ACCESS_ADSERVICES_*` permissions are removed. This was verified in the built APK.
- **AdMob** is in Google Play's Families self-certified ads SDK list. Mediation adapters would need to be checked individually; there are none today. Per Google's policy page, the self-certification program was **not accepting new SDKs** when checked, so only already-certified networks can be added.
- **Before submitting, re-check against the live policy pages:** the Play Families policy, Families Self-Certified Ads SDK policy, AdMob program policies, rewarded-ads policy and the AdMob Families guidance. Policies change, and this document records the October 2026 design.

## Test vs production configuration
- **Development (current):** Google's public **sample** IDs only. App ID `ca-app-pub-3940256099942544~3347511713` (manifest placeholder default); rewarded `…/5224354917`, interstitial `…/1033173712`; `initializeForTesting: true`. In the browser, a labelled simulated ad is used instead (no SDK).
- **Production:** no real IDs exist yet, and none were invented.
  1. Create an AdMob account, add the app, and create one Rewarded and one Interstitial unit. Set the app's content rating to **G**.
  2. Copy `.env.example` to `.env.production` and fill in `VITE_ADS_TEST_MODE=false`, `VITE_ADMOB_REWARDED_ID` and `VITE_ADMOB_INTERSTITIAL_ID`.
  3. Build with `./gradlew bundleRelease -PADMOB_APP_ID=ca-app-pub-XXXX~YYYY`.
  4. Register your own phone as a test device before tapping any ad. **Never click live ads.**
  5. Publish `app-ads.txt` on your developer website.
- **Revenue is not enabled** until steps 1–5 are done and AdMob approves the app.

## Revenue model (editable: `npm run revenue`)

Every input is an **assumption**, and the DAU figures are hypothetical scale points, not forecasts. eCPM inputs sit deliberately *below* published global ranges because ads are non-personalised, partly child-directed and Android-only.

| Scenario | DAU | Rounds/DAU | Ad imps/DAU | Rewarded imps/day | Interstitial imps/day | Revenue/day | Revenue/30 days | ARPDAU |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| conservative | 1,000 | 6.0 | 0.64 | 168 | 472 | $1.213 | $36 | $0.001 |
| base | 5,000 | 10.0 | 1.63 | 3,400 | 4,760 | $35 | $1,040 | $0.007 |
| optimistic | 25,000 | 15.0 | 3.12 | 41,400 | 36,656 | $597 | $17,918 | $0.024 |

Key assumptions (the full list is in the script):

| | Conservative | Base | Optimistic |
|---|--:|--:|--:|
| Sessions/DAU | 1.5 | 2 | 2.5 |
| Rounds/session | 4 | 5 | 6 |
| Child share (rewarded only) | 40% | 30% | 25% |
| Fill rate | 70% | 85% | 92% |
| Rewarded opt-in per results screen | 4% | 8% | 12% |
| Rewarded eCPM | $3 | $6 | $10 |
| Interstitial eCPM | $1.5 | $3 | $5 |

**Market reference points, not our data:** Playwire 2025 (via a Playio blog summary) puts rewarded video at roughly $8–18 eCPM globally and interstitials at about $2.5–5. The Appodeal Q4 2024 report finds North America and Europe highest, with Android below iOS. Sources: [Playio](https://blog.playio.co/mobile-game-ecpm-benchmarks-2026), [Appodeal Q4 2024](https://appodeal.com/the-mobile-ecpm-report-updated-q4-2024-view).

**Honest reading.** With these respectful ad rules, meaningful income needs tens of thousands of daily players. *Downloads do not create revenue; retained, playing users do.* The biggest levers, in order, are: **(1) retention** (DAU compounds), **(2) rounds per session**, **(3) rewarded opt-in** (better rewards, not more prompts), and **(4) geography and eCPM**.

**Before increasing ad frequency,** all of these should hold: D7 retention is stable or rising across a two-week A/B test, ad-related abandonment stays below 3%, rounds per session does not fall, and store reviews don't mention ads. Raise one cap at a time (for example, 4 → 3 rounds) and measure the impact.

## Future options (not built)
1. **"Remove ads" one-time purchase.** It is the simplest to implement and the most requested in the genre's reviews (see the research).
2. **Cosmetic packs** (looks for Pip, themes). Never pay-to-win.
3. **Premium challenge packs.**

There are no subscriptions and no paid currency aimed at children. In-app purchases would require purchase-flow parental safeguards and updated Families disclosures.
