import type { Gesture, Landmark } from './types';

// MediaPipe hand landmark indices.
const WRIST = 0;
const FINGERS: [mcp: number, pip: number, tip: number][] = [
  [5, 6, 8], // index
  [9, 10, 12], // middle
  [13, 14, 16], // ring
  [17, 18, 20], // pinky
];

const d = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y);

/** A finger counts as extended when its tip is clearly farther from the wrist
 *  than its PIP joint. Ratio-based, so it is independent of hand size,
 *  distance to camera and (mostly) hand rotation. */
export function fingerStates(lm: Landmark[]): boolean[] {
  const w = lm[WRIST];
  return FINGERS.map(([, pip, tip]) => d(w, lm[tip]) > d(w, lm[pip]) * 1.2);
}

/** Rule-based classifier for the four launch gestures. Thumb is ignored on
 *  purpose: thumb state is the least reliable signal from a front camera. */
export function classifyGesture(lm: Landmark[] | undefined): Gesture {
  if (!lm || lm.length < 21) return 'none';
  const [i, m, r, p] = fingerStates(lm);
  const n = [i, m, r, p].filter(Boolean).length;
  if (n === 4) return 'palm';
  if (n === 0) return 'fist';
  if (i && !m && !r && !p) return 'point';
  if (i && m && !r && !p) return 'peace';
  return 'none';
}

/** Palm centre = mean of wrist + four MCP joints. Steadier than the wrist
 *  alone and unaffected by finger movement, so gestures don't jolt position. */
export function palmCenter(lm: Landmark[]): { x: number; y: number } {
  const ids = [0, 5, 9, 13, 17];
  let x = 0;
  let y = 0;
  for (const k of ids) {
    x += lm[k].x;
    y += lm[k].y;
  }
  return { x: x / ids.length, y: y / ids.length };
}

/** Bounding-box diagonal of the hand relative to the frame. */
export function handSize(lm: Landmark[]): number {
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (const p of lm) {
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  }
  return Math.hypot(x1 - x0, y1 - y0);
}

/** Debounces raw per-frame classifications: a new gesture only becomes the
 *  stable gesture after it has been observed continuously for `holdMs`. */
export class GestureStabilizer {
  stable: Gesture = 'none';
  private candidate: Gesture = 'none';
  private candidateSince = 0;
  private stableSince = 0;

  constructor(public holdMs = 120) {}

  update(raw: Gesture, now: number): Gesture {
    if (raw !== this.candidate) {
      this.candidate = raw;
      this.candidateSince = now;
    }
    if (this.candidate !== this.stable && now - this.candidateSince >= this.holdMs) {
      this.stable = this.candidate;
      this.stableSince = now;
    }
    return this.stable;
  }

  heldMs(now: number): number {
    return now - this.stableSince;
  }

  reset(now = 0): void {
    this.stable = this.candidate = 'none';
    this.candidateSince = this.stableSince = now;
  }
}

export const OPPOSITE: Record<Exclude<Gesture, 'none'>, Exclude<Gesture, 'none'>> = {
  palm: 'fist',
  fist: 'palm',
  point: 'peace',
  peace: 'point',
};

export const GESTURE_LABEL: Record<Gesture, string> = {
  palm: 'Open hand',
  fist: 'Fist',
  point: 'One finger',
  peace: 'Two fingers',
  none: '—',
};
