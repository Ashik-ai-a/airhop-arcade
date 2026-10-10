/**
 * Ad unit configuration.
 *
 * Development uses Google's official, public *sample* ad unit IDs, which always
 * serve test ads and never generate revenue or invalid traffic:
 *   https://developers.google.com/admob/android/test-ads
 *
 * Production IDs are injected at build time from environment variables (see
 * .env.example). They are deliberately NOT committed and NOT invented here.
 * If a production build has no IDs, ads are simply disabled.
 */
export const GOOGLE_TEST_IDS = {
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
};

const env = import.meta.env;

export const AD_CONFIG = {
  /** Test mode unless explicitly turned off for a release build. */
  testMode: env.VITE_ADS_TEST_MODE !== 'false',
  rewarded: env.VITE_ADMOB_REWARDED_ID as string | undefined,
  interstitial: env.VITE_ADMOB_INTERSTITIAL_ID as string | undefined,
};

export function adUnitIds(): { rewarded: string; interstitial: string } | null {
  if (AD_CONFIG.testMode) return GOOGLE_TEST_IDS;
  if (AD_CONFIG.rewarded && AD_CONFIG.interstitial) return { rewarded: AD_CONFIG.rewarded, interstitial: AD_CONFIG.interstitial };
  return null;
}
