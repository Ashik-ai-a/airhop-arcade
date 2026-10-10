import { OneEuroFilter } from '../core/oneEuro';
import { DEFAULT_CALIBRATION, mapToControl, type Calibration, type ControlMapping } from './calibration';
import { GestureStabilizer } from './gestures';
import type { HandSource, HandState, TrackingStats } from './types';

export interface EngineSettings {
  sensitivity: number;
  mapping: ControlMapping;
  calibration: Calibration;
}

/** Hand is reported as "lost" after this long without a detection. Short
 *  dropouts (motion blur, a single missed frame) are bridged by holding the
 *  last position, so the character never jumps unpredictably. */
export const LOST_AFTER_MS = 250;

/**
 * Shared hand-tracking engine used by every game.
 * Source (camera | touch) -> smoothing -> calibration/sensitivity -> gesture
 * debounce -> HandState. Games never talk to the camera directly.
 */
export class TrackingEngine {
  source: HandSource | null = null;
  settings: EngineSettings = { sensitivity: 1, mapping: 'calibrated', calibration: DEFAULT_CALIBRATION };
  readonly state: HandState = {
    present: false, x: 0.5, y: 0.5, dispX: 0.5, dispY: 0.5, size: 0,
    gesture: 'none', gestureHeldMs: 0, lostForMs: Infinity,
  };
  readonly stats: TrackingStats = { detectMs: 0, trackHz: 0, renderFps: 0 };

  // Tuned by grid search (tests/core.test.ts): lower jitter AND ~87% of a fast
  // move tracked within 100 ms at 30 Hz. Re-tune on real devices.
  private fx = new OneEuroFilter(0.8, 1.0);
  private fy = new OneEuroFilter(0.8, 1.0);
  private stabilizer = new GestureStabilizer(120);
  private lastSeen = -Infinity;
  private frameTimes: number[] = [];

  setSource(src: HandSource | null): void {
    this.source?.stop();
    this.source = src;
    this.reset();
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
    this.stabilizer.reset(performance.now());
    this.lastSeen = -Infinity;
    Object.assign(this.state, { present: false, gesture: 'none', gestureHeldMs: 0, lostForMs: Infinity, landmarks: undefined });
  }

  /** Call once per animation frame. */
  update(now: number): HandState {
    this.frameTimes.push(now);
    while (this.frameTimes.length && now - this.frameTimes[0] > 1000) this.frameTimes.shift();
    this.stats.renderFps = this.frameTimes.length;

    const src = this.source;
    const s = this.state;
    if (!src) return s;
    const sample = src.poll(now);
    if (sample) {
      this.stats.detectMs = src.stats.detectMs;
      this.stats.trackHz = src.stats.trackHz;
      if (sample.present) {
        if (now - this.lastSeen > 500) {
          // Re-acquired after a real loss: don't smooth from a stale position.
          this.fx.reset();
          this.fy.reset();
        }
        this.lastSeen = now;
        const touch = src.kind === 'touch';
        const sx = touch ? sample.x : this.fx.filter(sample.x, now / 1000);
        const sy = touch ? sample.y : this.fy.filter(sample.y, now / 1000);
        s.dispX = sx;
        s.dispY = sy;
        const c = touch ? { x: Math.min(1, Math.max(0, sx)), y: Math.min(1, Math.max(0, sy)) }
          : mapToControl(sx, sy, this.settings.calibration, this.settings.sensitivity, this.settings.mapping);
        s.x = c.x;
        s.y = c.y;
        s.size = sample.size;
        s.landmarks = sample.landmarks;
        s.gesture = this.stabilizer.update(sample.rawGesture, now);
        s.gestureHeldMs = this.stabilizer.heldMs(now);
      } else {
        s.landmarks = undefined;
        s.gesture = this.stabilizer.update('none', now);
      }
    }
    s.lostForMs = now - this.lastSeen;
    s.present = s.lostForMs < LOST_AFTER_MS;
    if (!s.present) s.gesture = 'none';
    return s;
  }
}

export const engine = new TrackingEngine();
