import type { AdCapState, AgeBand } from '../progress/profile';

/**
 * Interstitial frequency policy. Conservative by design; tune only with
 * measured retention data (see docs/04-monetization.md).
 */
export const INTERSTITIAL_POLICY = {
  minCompletedRounds: 4, // at most one interstitial per 4 finished rounds
  minSecondsBetween: 180,
  minSecondsIntoSession: 120, // never right after opening the app
  minSessionsBeforeFirst: 2, // no interstitials during a player's first session
  allowForChildren: false, // under-13 players only ever see opt-in rewarded ads
};

export interface CapContext {
  now: number; // ms
  sessionStartedAt: number; // ms
  sessionCount: number; // including current
  ageBand: AgeBand | null;
  /** True during first-time flows (age gate, permission, calibration, tutorial). */
  onboarding: boolean;
  /** Must be a natural break; the runner never asks during gameplay. */
  atNaturalBreak: boolean;
}

export function canShowInterstitial(cap: AdCapState, c: CapContext, p = INTERSTITIAL_POLICY): boolean {
  if (!c.atNaturalBreak || c.onboarding) return false;
  if (c.ageBand === null) return false; // unknown age: treat as child
  if (c.ageBand === 'child' && !p.allowForChildren) return false;
  if (c.sessionCount < p.minSessionsBeforeFirst) return false;
  if ((c.now - c.sessionStartedAt) / 1000 < p.minSecondsIntoSession) return false;
  if (cap.roundsSinceInterstitial < p.minCompletedRounds) return false;
  if (cap.lastInterstitialAt !== null && (c.now - cap.lastInterstitialAt) / 1000 < p.minSecondsBetween) return false;
  return true;
}

export function noteRoundCompleted(cap: AdCapState): void {
  cap.roundsSinceInterstitial++;
}

export function noteInterstitialShown(cap: AdCapState, now: number): void {
  cap.roundsSinceInterstitial = 0;
  cap.lastInterstitialAt = now;
}

/** Neutral age screen -> age band. Free-entry year, nothing pre-filled. */
export function ageBandFromBirthYear(year: number, currentYear = new Date().getFullYear()): AgeBand | null {
  if (!Number.isInteger(year) || year < currentYear - 120 || year > currentYear) return null;
  // Conservative: assume the birthday hasn't happened yet this year, so a
  // 12-or-13-year-old is treated as 12.
  const age = currentYear - year - 1;
  if (age < 13) return 'child';
  if (age < 18) return 'teen';
  return 'adult';
}

/** Ad request configuration derived from the age band (Families policy). */
export function adRequestConfig(ageBand: AgeBand | null) {
  const child = ageBand === null || ageBand === 'child';
  return {
    tagForChildDirectedTreatment: child,
    tagForUnderAgeOfConsent: child || ageBand === 'teen',
    maxAdContentRating: 'General' as const, // family brand: G for everyone
    nonPersonalized: true, // default for all users; see docs for the trade-off
  };
}
