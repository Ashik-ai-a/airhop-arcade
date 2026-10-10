import { DEFAULT_CALIBRATION, type Calibration, type ControlMapping } from '../tracking/calibration';
import type { GameId } from '../games/types';

export type AgeBand = 'child' | 'teen' | 'adult';

export interface Settings {
  inputMode: 'camera' | 'touch';
  cameraBg: boolean; // camera mode (live image) vs arcade mode
  cameraDim: number; // 0..0.85 darkening over the live image for contrast
  charOpacity: number; // 0.4..1
  sensitivity: number; // 0.6..1.6
  mapping: ControlMapping;
  sound: boolean;
  music: boolean;
  volume: number; // 0..1
  reducedMotion: boolean;
  highContrast: boolean;
  assist: boolean; // relaxed pace
  largeText: boolean;
  showPerf: boolean;
  devAdNoFill: boolean; // dev builds only: simulate ad load failure
}

export interface AdCapState {
  roundsSinceInterstitial: number;
  lastInterstitialAt: number | null;
}

export interface Profile {
  version: 1;
  createdAt: number;
  ageBand: AgeBand | null;
  settings: Settings;
  calibration: Calibration;
  /** bests[gameId]['std' | 'assist'] */
  bests: Partial<Record<GameId, { std?: number; assist?: number }>>;
  plays: Partial<Record<GameId, number>>;
  sparks: number;
  totalSparks: number;
  achievements: Record<string, number>;
  skins: string[];
  skin: string;
  daily: { completed: string[] };
  seenIntro: Partial<Record<GameId, boolean>>;
  gestureCheckDone: boolean;
  sessionCount: number;
  adCap: AdCapState;
  /** Local-only product metrics (never transmitted). See docs/analytics. */
  metrics: Record<string, number>;
}

export const DEFAULT_SETTINGS: Settings = {
  inputMode: 'camera',
  cameraBg: true,
  cameraDim: 0.45,
  charOpacity: 1,
  sensitivity: 1,
  mapping: 'calibrated',
  sound: true,
  music: true,
  volume: 0.7,
  reducedMotion: false,
  highContrast: false,
  assist: false,
  largeText: false,
  showPerf: false,
  devAdNoFill: false,
};

export function newProfile(now = Date.now()): Profile {
  return {
    version: 1,
    createdAt: now,
    ageBand: null,
    settings: { ...DEFAULT_SETTINGS },
    calibration: { ...DEFAULT_CALIBRATION },
    bests: {},
    plays: {},
    sparks: 0,
    totalSparks: 0,
    achievements: {},
    skins: ['pip'],
    skin: 'pip',
    daily: { completed: [] },
    seenIntro: {},
    gestureCheckDone: false,
    sessionCount: 0,
    adCap: { roundsSinceInterstitial: 0, lastInterstitialAt: null },
    metrics: {},
  };
}

/** Defensive merge so older/corrupt saves never crash the app. */
export function migrate(raw: unknown): Profile {
  const base = newProfile();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Profile>;
  return {
    ...base,
    ...r,
    version: 1,
    settings: { ...base.settings, ...(r.settings ?? {}) },
    calibration: { ...base.calibration, ...(r.calibration ?? {}) },
    adCap: { ...base.adCap, ...(r.adCap ?? {}) },
    daily: { completed: Array.isArray(r.daily?.completed) ? r.daily!.completed.slice(-60) : [] },
    skins: Array.isArray(r.skins) && r.skins.length ? r.skins : base.skins,
  };
}

/** Key-value persistence. localStorage persists inside the Android WebView's
 *  app-private storage; it is wiped on uninstall and never leaves the device. */
export interface KV {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const browserKV: KV = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage full/blocked: play continues */ } },
  remove: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

const KEY = 'airhop.profile.v1';

export class ProfileStore {
  profile: Profile;
  constructor(private kv: KV = browserKV) {
    let parsed: unknown = null;
    try { parsed = JSON.parse(kv.get(KEY) ?? 'null'); } catch { parsed = null; }
    this.profile = migrate(parsed);
  }
  save(): void {
    this.kv.set(KEY, JSON.stringify(this.profile));
  }
  reset(): void {
    this.kv.remove(KEY);
    this.profile = newProfile();
  }
  bump(metric: string, by = 1): void {
    this.profile.metrics[metric] = (this.profile.metrics[metric] ?? 0) + by;
  }
}
