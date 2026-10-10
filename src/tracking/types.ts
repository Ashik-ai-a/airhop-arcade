export type Gesture = 'palm' | 'fist' | 'point' | 'peace' | 'none';
export const GESTURES: readonly Exclude<Gesture, 'none'>[] = ['palm', 'fist', 'point', 'peace'];

export interface Landmark { x: number; y: number; z: number }

/** One raw observation from a hand source. Coordinates are in
 *  *display* space: 0..1, already mirrored for the front camera so that
 *  moving your hand to your right moves it right on screen. */
export interface HandSample {
  t: number; // ms (performance.now)
  present: boolean;
  x: number;
  y: number;
  /** Rough hand size relative to frame (0..1) for "move back" hints. */
  size: number;
  rawGesture: Gesture;
  landmarks?: Landmark[];
}

/** What games consume each frame. */
export interface HandState {
  present: boolean;
  /** Control-space position 0..1 after smoothing + calibration + sensitivity. */
  x: number;
  y: number;
  /** Smoothed display-space position (for drawing on top of the camera). */
  dispX: number;
  dispY: number;
  size: number;
  /** Debounced gesture. */
  gesture: Gesture;
  /** How long (ms) the gesture has been stable. */
  gestureHeldMs: number;
  /** Time since the hand was last seen (0 when present). */
  lostForMs: number;
  landmarks?: Landmark[];
}

export interface TrackingStats {
  detectMs: number; // EMA of model inference time
  trackHz: number; // detections per second
  renderFps: number;
}

export interface HandSource {
  readonly kind: 'camera' | 'touch';
  start(): Promise<void>;
  stop(): void;
  /** Called once per render frame; returns a fresh sample if one is available. */
  poll(now: number): HandSample | null;
  readonly video?: HTMLVideoElement;
  readonly stats: { detectMs: number; trackHz: number };
}
