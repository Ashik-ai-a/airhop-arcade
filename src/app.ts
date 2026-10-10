import { createAdService, type AdService } from './ads/adService';
import { canShowInterstitial, noteInterstitialShown, noteRoundCompleted } from './ads/policy';
import type { GameId, PlayMode, RunResult } from './games/types';
import { audio } from './platform/audio';
import { ProfileStore } from './progress/profile';
import {
  ACHIEVEMENTS, DAILY_REWARD, dailyChallenge, evaluateAchievements, isDailyDone, recordBest, type DailyChallenge,
} from './progress/progression';
import { CameraHandSource } from './tracking/cameraSource';
import { engine } from './tracking/engine';
import { TouchHandSource } from './tracking/touchSource';

export type ScreenFn = (params?: any) => { node: HTMLElement; cleanup?: () => void };

export interface PartyState {
  players: { name: string; score: number | null }[];
  index: number;
}

export interface RunPlan {
  gameId: GameId;
  mode: PlayMode;
  seed: number;
  assist: boolean;
  daily?: DailyChallenge;
  party?: PartyState;
}

/** Bookkeeping for one run, so a rewarded "continue" never double-counts. */
export interface RunLedger {
  committed: boolean;
  sparksAwarded: number;
  bestBefore: number;
  newRecord: boolean;
  newAchievements: string[];
  dailyCompleted: boolean;
  doubled: boolean;
}

class App {
  store = new ProfileStore();
  ads: AdService;
  sessionStartedAt = Date.now();
  root!: HTMLElement;
  private screens = new Map<string, ScreenFn>();
  private current: { node: HTMLElement; cleanup?: () => void } | null = null;
  camera: CameraHandSource | null = null;
  touch = new TouchHandSource();
  onboarding = false;

  constructor() {
    this.ads = createAdService(() => this.p.settings.devAdNoFill);
  }

  unlockAudio(): void {
    audio.unlock();
  }

  get p() {
    return this.store.profile;
  }

  register(name: string, fn: ScreenFn): void {
    this.screens.set(name, fn);
  }

  go(name: string, params?: unknown): void {
    this.current?.cleanup?.();
    this.current?.node.remove();
    const fn = this.screens.get(name);
    if (!fn) throw new Error(`Unknown screen ${name}`);
    this.current = fn(params);
    this.root.appendChild(this.current.node);
  }

  save(): void {
    this.store.save();
  }

  applySettings(): void {
    const s = this.p.settings;
    document.documentElement.classList.toggle('large-text', s.largeText);
    document.documentElement.classList.toggle('reduced-motion', s.reducedMotion);
    audio.sound = s.sound;
    audio.music = s.music;
    audio.volume = s.volume;
    audio.apply();
    engine.settings.sensitivity = s.sensitivity;
    engine.settings.mapping = s.mapping;
    engine.settings.calibration = this.p.calibration;
  }

  // ---------- Input lifecycle ----------
  /** Start the chosen input. Camera is only ever started from inside a game
   *  flow (never on the menus) and is stopped by stopInput(). */
  async startInput(): Promise<void> {
    if (this.p.settings.inputMode === 'touch') {
      if (engine.source !== this.touch) {
        engine.setSource(this.touch);
        await this.touch.start();
      }
      return;
    }
    if (this.camera?.running && engine.source === this.camera) return;
    this.camera ??= new CameraHandSource();
    await this.camera.start();
    engine.setSource(this.camera);
  }

  stopInput(): void {
    engine.setSource(null); // stops camera tracks => camera light turns off
  }

  get cameraActive(): boolean {
    return engine.source?.kind === 'camera' && !!this.camera?.running;
  }

  // ---------- Run commit ----------
  newLedger(gameId: GameId, assist: boolean): RunLedger {
    const b = this.p.bests[gameId];
    return {
      committed: false, sparksAwarded: 0, bestBefore: (assist ? b?.assist : b?.std) ?? 0,
      newRecord: false, newAchievements: [], dailyCompleted: false, doubled: false,
    };
  }

  /** Idempotent: called at each game over (a continued run is committed again
   *  with its improved result; only the difference is awarded). */
  commitRun(plan: RunPlan, result: RunResult, ledger: RunLedger): void {
    const p = this.p;
    if (!ledger.committed) {
      p.plays[plan.gameId] = (p.plays[plan.gameId] ?? 0) + 1;
      noteRoundCompleted(p.adCap);
      this.store.bump('rounds_completed');
      this.store.bump(`rounds_${plan.gameId}`);
    }
    // Personal records only from solo runs (party turns may be other people;
    // daily uses a fixed format).
    if (plan.mode === 'solo') {
      recordBest(p, plan.gameId, result.score, plan.assist);
      // Compared with the best from *before* this run, so a continued run
      // doesn't count as beating its own first half.
      ledger.newRecord = result.score > ledger.bestBefore && ledger.bestBefore > 0;
    }
    const sparksDelta = Math.max(0, result.sparks - ledger.sparksAwarded);
    p.sparks += sparksDelta;
    p.totalSparks += sparksDelta;
    ledger.sparksAwarded += sparksDelta;

    if (plan.daily && !isDailyDone(p, plan.daily.date) && result.score >= plan.daily.target) {
      p.daily.completed.push(plan.daily.date);
      p.daily.completed = p.daily.completed.slice(-60);
      p.sparks += DAILY_REWARD;
      p.totalSparks += DAILY_REWARD;
      ledger.dailyCompleted = true;
      this.store.bump('daily_completed');
    }
    const partyPlayers = plan.party && plan.party.index === plan.party.players.length - 1 ? plan.party.players.length : 0;
    const earned = evaluateAchievements(p, { gameId: plan.gameId, mode: plan.mode, result, newRecord: ledger.newRecord, partyPlayers });
    const dailyCount = p.daily.completed.length;
    if (dailyCount >= 1 && !('daily_1' in p.achievements) && !earned.includes('daily_1')) earned.push('daily_1');
    if (dailyCount >= 5 && !('daily_5' in p.achievements) && !earned.includes('daily_5')) earned.push('daily_5');
    for (const id of earned) p.achievements[id] = Date.now();
    ledger.newAchievements.push(...earned);
    ledger.committed = true;
    this.save();
  }

  achievementName(id: string): string {
    return ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id;
  }

  /** Called only at natural breaks (leaving results / party standings). */
  async maybeInterstitial(): Promise<void> {
    const ok = canShowInterstitial(this.p.adCap, {
      now: Date.now(), sessionStartedAt: this.sessionStartedAt, sessionCount: this.p.sessionCount,
      ageBand: this.p.ageBand, onboarding: this.onboarding, atNaturalBreak: true,
    });
    if (!ok) return;
    const shown = await this.ads.showInterstitial();
    if (shown) {
      noteInterstitialShown(this.p.adCap, Date.now());
      this.store.bump('interstitial_shown');
      this.save();
    }
  }

  today(): DailyChallenge {
    return dailyChallenge();
  }
}

export const app = new App();
