import { describe, expect, it } from 'vitest';
import {
  adRequestConfig, ageBandFromBirthYear, canShowInterstitial, INTERSTITIAL_POLICY, noteInterstitialShown,
} from '../src/ads/policy';
import { migrate, newProfile, ProfileStore, type KV } from '../src/progress/profile';
import {
  canUnlockSkin, dailyChallenge, daysThisWeek, evaluateAchievements, recordBest, SKINS, unlockSkin,
} from '../src/progress/progression';
import { GOOGLE_TEST_IDS } from '../src/ads/config';

describe('records', () => {
  it('first score is not a "new record"; beating it is', () => {
    const p = newProfile();
    expect(recordBest(p, 'airhop', 10, false).newRecord).toBe(false);
    expect(p.bests.airhop?.std).toBe(10);
    expect(recordBest(p, 'airhop', 8, false).newRecord).toBe(false);
    expect(recordBest(p, 'airhop', 12, false).newRecord).toBe(true);
    expect(p.bests.airhop?.std).toBe(12);
  });
  it('relaxed-pace scores are stored separately', () => {
    const p = newProfile();
    recordBest(p, 'keeper', 30, true);
    expect(p.bests.keeper?.std).toBeUndefined();
    expect(p.bests.keeper?.assist).toBe(30);
  });
});

describe('achievements', () => {
  it('awards each badge once', () => {
    const p = newProfile();
    const run = { gameId: 'airhop' as const, mode: 'solo' as const, result: { score: 26, sparks: 3, stats: {} }, newRecord: false };
    const first = evaluateAchievements(p, run);
    expect(first).toEqual(expect.arrayContaining(['first_flight', 'airhop_10', 'airhop_25']));
    expect(first).not.toContain('airhop_50');
    for (const id of first) p.achievements[id] = 1;
    expect(evaluateAchievements(p, run)).toEqual([]);
  });
  it('party host only for 3+ players in party mode', () => {
    const p = newProfile();
    const base = { gameId: 'echo' as const, result: { score: 1, sparks: 0, stats: {} }, newRecord: false };
    expect(evaluateAchievements(p, { ...base, mode: 'party', partyPlayers: 2 })).not.toContain('party_3');
    expect(evaluateAchievements(p, { ...base, mode: 'party', partyPlayers: 3 })).toContain('party_3');
  });
});

describe('daily challenge', () => {
  it('is the same for everyone on a date and changes across dates', () => {
    expect(dailyChallenge('2026-10-10')).toEqual(dailyChallenge('2026-10-10'));
    const games = new Set(Array.from({ length: 30 }, (_, i) => dailyChallenge(`2026-11-${String(i + 1).padStart(2, '0')}`).gameId));
    expect(games.size).toBeGreaterThan(1);
  });
  it('counts days this week without any streak penalty', () => {
    const p = newProfile();
    p.daily.completed = ['2026-10-10', '2026-10-08', '2026-09-01'];
    expect(daysThisWeek(p, new Date(2026, 9, 10))).toBe(2);
  });
});

describe('cosmetics', () => {
  it('spark skins cost sparks; badge skins need the badge', () => {
    const p = newProfile();
    const mint = SKINS.find((s) => s.id === 'mint')!;
    const golden = SKINS.find((s) => s.id === 'golden')!;
    expect(canUnlockSkin(p, mint)).toBe(false);
    p.sparks = 100;
    expect(unlockSkin(p, mint)).toBe(true);
    expect(p.sparks).toBe(100 - mint.cost!);
    expect(unlockSkin(p, mint)).toBe(false); // already owned
    expect(canUnlockSkin(p, golden)).toBe(false);
    p.achievements.airhop_50 = 1;
    expect(unlockSkin(p, golden)).toBe(true);
  });
});

describe('profile persistence', () => {
  const memKV = (): KV & { data: Record<string, string> } => {
    const data: Record<string, string> = {};
    return { data, get: (k) => data[k] ?? null, set: (k, v) => { data[k] = v; }, remove: (k) => { delete data[k]; } };
  };
  it('round-trips through storage', () => {
    const kv = memKV();
    const a = new ProfileStore(kv);
    a.profile.sparks = 42;
    a.save();
    expect(new ProfileStore(kv).profile.sparks).toBe(42);
  });
  it('survives corrupt or partial saves', () => {
    const kv = memKV();
    kv.data['airhop.profile.v1'] = '{not json';
    expect(new ProfileStore(kv).profile.version).toBe(1);
    const m = migrate({ sparks: 5, settings: { sound: false } });
    expect(m.sparks).toBe(5);
    expect(m.settings.sound).toBe(false);
    expect(m.settings.sensitivity).toBe(1); // defaults filled in
  });
});

describe('ad policy', () => {
  const ctx = (o: Partial<Parameters<typeof canShowInterstitial>[1]> = {}) => ({
    now: 1_000_000, sessionStartedAt: 0, sessionCount: 3, ageBand: 'adult' as const,
    onboarding: false, atNaturalBreak: true, ...o,
  });
  const cap = (rounds = 10, last: number | null = null) => ({ roundsSinceInterstitial: rounds, lastInterstitialAt: last });

  it('allows an interstitial only at a natural break after enough rounds', () => {
    expect(canShowInterstitial(cap(), ctx())).toBe(true);
    expect(canShowInterstitial(cap(), ctx({ atNaturalBreak: false }))).toBe(false);
    expect(canShowInterstitial(cap(INTERSTITIAL_POLICY.minCompletedRounds - 1), ctx())).toBe(false);
  });
  it('never in the first session, during onboarding, or right after launch', () => {
    expect(canShowInterstitial(cap(), ctx({ sessionCount: 1 }))).toBe(false);
    expect(canShowInterstitial(cap(), ctx({ onboarding: true }))).toBe(false);
    expect(canShowInterstitial(cap(), ctx({ now: 30_000 }))).toBe(false);
  });
  it('never for children or unknown age', () => {
    expect(canShowInterstitial(cap(), ctx({ ageBand: 'child' }))).toBe(false);
    expect(canShowInterstitial(cap(), ctx({ ageBand: null }))).toBe(false);
  });
  it('respects the minimum time between interstitials', () => {
    const c = cap();
    noteInterstitialShown(c, 1_000_000);
    expect(c.roundsSinceInterstitial).toBe(0);
    c.roundsSinceInterstitial = 10;
    expect(canShowInterstitial(c, ctx({ now: 1_000_000 + 60_000 }))).toBe(false);
    expect(canShowInterstitial(c, ctx({ now: 1_000_000 + 181_000 }))).toBe(true);
  });
  it('neutral age screen maps years conservatively', () => {
    expect(ageBandFromBirthYear(2014, 2026)).toBe('child'); // 11 or 12
    expect(ageBandFromBirthYear(2013, 2026)).toBe('child'); // 12 or 13 -> treated as 12
    expect(ageBandFromBirthYear(2012, 2026)).toBe('teen');
    expect(ageBandFromBirthYear(2000, 2026)).toBe('adult');
    expect(ageBandFromBirthYear(2030, 2026)).toBeNull();
    expect(ageBandFromBirthYear(1800, 2026)).toBeNull();
  });
  it('child and unknown users get child-directed, G-rated, non-personalised ads', () => {
    for (const band of ['child', null] as const) {
      const c = adRequestConfig(band);
      expect(c.tagForChildDirectedTreatment).toBe(true);
      expect(c.maxAdContentRating).toBe('General');
      expect(c.nonPersonalized).toBe(true);
    }
    expect(adRequestConfig('adult').tagForChildDirectedTreatment).toBe(false);
  });
  it('dev builds use Google’s public sample ad units only', () => {
    expect(GOOGLE_TEST_IDS.rewarded.startsWith('ca-app-pub-3940256099942544/')).toBe(true);
    expect(GOOGLE_TEST_IDS.interstitial.startsWith('ca-app-pub-3940256099942544/')).toBe(true);
  });
});
