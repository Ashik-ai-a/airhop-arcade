import { Capacitor } from '@capacitor/core';
import type { AgeBand } from '../progress/profile';
import { adRequestConfig } from './policy';
import { adUnitIds, AD_CONFIG } from './config';

export interface RewardedOutcome {
  /** True ONLY when the ad SDK confirmed the reward (watched to completion). */
  rewarded: boolean;
  reason?: 'not-ready' | 'failed' | 'closed-early';
}

export interface AdService {
  readonly kind: 'admob' | 'dev-sim' | 'disabled';
  init(ageBand: AgeBand | null): Promise<void>;
  rewardedReady(): boolean;
  showRewarded(): Promise<RewardedOutcome>;
  /** Shows an interstitial if one is loaded. Never blocks: resolves quickly if not. */
  showInterstitial(): Promise<boolean>;
  /** Re-open the consent / privacy options form where applicable. */
  privacyOptions(): Promise<void>;
  readonly consentStatus: string;
}

// ---------------- AdMob (Android / iOS) ----------------
class AdMobService implements AdService {
  readonly kind = 'admob' as const;
  consentStatus = 'unknown';
  private ready = { rewarded: false, interstitial: false };
  private npa = true;
  private ids = adUnitIds();
  private mod: typeof import('@capacitor-community/admob') | null = null;

  async init(ageBand: AgeBand | null): Promise<void> {
    if (!this.ids) return;
    const m = (this.mod = await import('@capacitor-community/admob'));
    const { AdMob, MaxAdContentRating, RewardAdPluginEvents, InterstitialAdPluginEvents, AdmobConsentStatus } = m;
    const cfg = adRequestConfig(ageBand);
    this.npa = cfg.nonPersonalized;
    await AdMob.initialize({
      initializeForTesting: AD_CONFIG.testMode,
      tagForChildDirectedTreatment: cfg.tagForChildDirectedTreatment,
      tagForUnderAgeOfConsent: cfg.tagForUnderAgeOfConsent,
      maxAdContentRating: MaxAdContentRating.General,
    });
    // GDPR/UK consent via Google's UMP. Not shown for child-directed users.
    if (!cfg.tagForChildDirectedTreatment) {
      try {
        const info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: cfg.tagForUnderAgeOfConsent });
        this.consentStatus = info.status;
        if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) {
          const after = await AdMob.showConsentForm();
          this.consentStatus = after.status;
        }
      } catch {
        this.consentStatus = 'error';
      }
    } else {
      this.consentStatus = 'child-directed';
    }
    AdMob.addListener(RewardAdPluginEvents.Loaded, () => (this.ready.rewarded = true));
    AdMob.addListener(RewardAdPluginEvents.FailedToLoad, () => (this.ready.rewarded = false));
    AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => (this.ready.interstitial = true));
    AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => (this.ready.interstitial = false));
    this.preloadRewarded();
    if (ageBand === 'teen' || ageBand === 'adult') this.preloadInterstitial();
  }

  private preloadRewarded(): void {
    if (!this.mod || !this.ids) return;
    this.ready.rewarded = false;
    this.mod.AdMob.prepareRewardVideoAd({ adId: this.ids.rewarded, isTesting: AD_CONFIG.testMode, npa: this.npa }).catch(() => undefined);
  }

  private preloadInterstitial(): void {
    if (!this.mod || !this.ids) return;
    this.ready.interstitial = false;
    this.mod.AdMob.prepareInterstitial({ adId: this.ids.interstitial, isTesting: AD_CONFIG.testMode, npa: this.npa }).catch(() => undefined);
  }

  rewardedReady(): boolean {
    return this.ready.rewarded;
  }

  async showRewarded(): Promise<RewardedOutcome> {
    if (!this.mod || !this.ready.rewarded) return { rewarded: false, reason: 'not-ready' };
    const { AdMob, RewardAdPluginEvents } = this.mod;
    let rewarded = false;
    const handles = await Promise.all([
      AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { rewarded = true; }),
    ]);
    try {
      const done = new Promise<void>((resolve) => {
        AdMob.addListener(RewardAdPluginEvents.Dismissed, () => resolve()).then((h) => handles.push(h));
        AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => resolve()).then((h) => handles.push(h));
      });
      await AdMob.showRewardVideoAd().catch(() => undefined);
      await done;
    } finally {
      handles.forEach((h) => h.remove());
      this.preloadRewarded();
    }
    return rewarded ? { rewarded } : { rewarded, reason: 'closed-early' };
  }

  async showInterstitial(): Promise<boolean> {
    if (!this.mod || !this.ready.interstitial) return false;
    try {
      await this.mod.AdMob.showInterstitial();
      return true;
    } catch {
      return false;
    } finally {
      this.preloadInterstitial();
    }
  }

  async privacyOptions(): Promise<void> {
    await this.mod?.AdMob.showPrivacyOptionsForm().catch(() => undefined);
  }
}

// ---------------- Browser development simulation ----------------
/** Simulated ads for browser development ONLY. Clearly labelled, never shown
 *  in native builds, contains no third-party code. Lets us test reward
 *  gating, early-close and no-fill paths without an ad SDK. */
class DevSimAdService implements AdService {
  readonly kind = 'dev-sim' as const;
  consentStatus = 'simulated';
  constructor(private noFill: () => boolean) {}
  async init(): Promise<void> {}
  rewardedReady(): boolean {
    return !this.noFill();
  }
  showRewarded(): Promise<RewardedOutcome> {
    if (this.noFill()) return Promise.resolve({ rewarded: false, reason: 'not-ready' });
    return this.overlay('Rewarded test ad', 5).then((completed) =>
      completed ? { rewarded: true } : { rewarded: false, reason: 'closed-early' },
    );
  }
  async showInterstitial(): Promise<boolean> {
    if (this.noFill()) return false;
    await this.overlay('Interstitial test ad', 3, true);
    return true;
  }
  async privacyOptions(): Promise<void> {}

  private overlay(title: string, seconds: number, closeAfter = false): Promise<boolean> {
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.className = 'devad';
      el.innerHTML = `<div class="devad-card"><div class="devad-tag">DEVELOPMENT · SIMULATED AD · NOT A REAL AD</div>
        <h2>${title}</h2><p class="devad-count"></p>
        <button class="btn btn-ghost devad-close">Close</button></div>`;
      document.body.appendChild(el);
      const count = el.querySelector('.devad-count')!;
      const close = el.querySelector<HTMLButtonElement>('.devad-close')!;
      let left = seconds;
      const tick = () => {
        count.textContent = left > 0 ? `Reward in ${left}s… (closing early = no reward)` : 'Complete ✓';
        if (closeAfter && left > 0) close.textContent = `Close in ${left}s`;
        if (closeAfter) close.disabled = left > 0;
      };
      tick();
      const iv = setInterval(() => {
        left--;
        tick();
        if (left <= 0) clearInterval(iv);
      }, 1000);
      close.onclick = () => {
        clearInterval(iv);
        el.remove();
        resolve(left <= 0);
      };
    });
  }
}

class DisabledAdService implements AdService {
  readonly kind = 'disabled' as const;
  consentStatus = 'disabled';
  async init(): Promise<void> {}
  rewardedReady() { return false; }
  async showRewarded(): Promise<RewardedOutcome> { return { rewarded: false, reason: 'not-ready' }; }
  async showInterstitial() { return false; }
  async privacyOptions(): Promise<void> {}
}

export function createAdService(noFill: () => boolean): AdService {
  if (Capacitor.isNativePlatform()) return adUnitIds() ? new AdMobService() : new DisabledAdService();
  return import.meta.env.DEV ? new DevSimAdService(noFill) : new DisabledAdService();
}
