// Editable advertising revenue model.   npm run revenue
// EVERY input below is an ASSUMPTION unless marked [market]. Change them freely.
// This is a planning tool, not a forecast or a promise of income.

const SCENARIOS = {
  conservative: {
    dau: 1_000, // daily active users
    sessionsPerDau: 1.5,
    roundsPerSession: 4,
    childShare: 0.4, // under-13: rewarded ads only, no interstitials (our policy)
    newUserShare: 0.25, // first-session users: no interstitials (our policy)
    fillRate: 0.7,
    rewardedOptInPerRound: 0.04, // share of results screens where the player watches a rewarded ad
    ecpmRewarded: 3.0, // USD, Android, mixed geography, non-personalised [market range: ~$8–18 global per Playwire 2025 via Playio; lower for NPA/child/Tier-3]
    ecpmInterstitial: 1.5, // USD [market range: ~$2.5–5 global per same source]
  },
  base: {
    dau: 5_000, sessionsPerDau: 2, roundsPerSession: 5, childShare: 0.3, newUserShare: 0.2,
    fillRate: 0.85, rewardedOptInPerRound: 0.08, ecpmRewarded: 6.0, ecpmInterstitial: 3.0,
  },
  optimistic: {
    dau: 25_000, sessionsPerDau: 2.5, roundsPerSession: 6, childShare: 0.25, newUserShare: 0.15,
    fillRate: 0.92, rewardedOptInPerRound: 0.12, ecpmRewarded: 10.0, ecpmInterstitial: 5.0,
  },
};

// Mirrors src/ads/policy.ts: at most 1 interstitial per 4 completed rounds,
// only at a natural break, never in the first session, never for children.
const ROUNDS_PER_INTERSTITIAL = 4;

export function model(s) {
  const roundsPerDau = s.sessionsPerDau * s.roundsPerSession;
  const rewardedPerDau = roundsPerDau * s.rewardedOptInPerRound;
  const interstitialEligibleDau = s.dau * (1 - s.childShare) * (1 - s.newUserShare);
  const interstitialsPerEligible = s.sessionsPerDau * Math.floor(s.roundsPerSession / ROUNDS_PER_INTERSTITIAL);
  const rewardedImps = s.dau * rewardedPerDau * s.fillRate;
  const interstitialImps = interstitialEligibleDau * interstitialsPerEligible * s.fillRate;
  const daily = (rewardedImps * s.ecpmRewarded + interstitialImps * s.ecpmInterstitial) / 1000;
  return {
    roundsPerDau,
    impsPerDau: (rewardedImps + interstitialImps) / s.dau,
    rewardedImps: Math.round(rewardedImps),
    interstitialImps: Math.round(interstitialImps),
    daily,
    monthly: daily * 30,
    arpdau: daily / s.dau,
  };
}

const usd = (n) => `$${n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 3 : 0 })}`;
console.log('| Scenario | DAU | Rounds/DAU | Ad imps/DAU | Rewarded imps/day | Interstitial imps/day | Revenue/day | Revenue/30 days | ARPDAU |');
console.log('|---|--:|--:|--:|--:|--:|--:|--:|--:|');
for (const [name, s] of Object.entries(SCENARIOS)) {
  const m = model(s);
  console.log(`| ${name} | ${s.dau.toLocaleString()} | ${m.roundsPerDau.toFixed(1)} | ${m.impsPerDau.toFixed(2)} | ${m.rewardedImps.toLocaleString()} | ${m.interstitialImps.toLocaleString()} | ${usd(m.daily)} | ${usd(m.monthly)} | ${usd(m.arpdau)} |`);
}
