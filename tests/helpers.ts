import type { Gesture, HandState, Landmark } from '../src/tracking/types';

export function hand(over: Partial<HandState> = {}): HandState {
  return {
    present: true, x: 0.5, y: 0.5, dispX: 0.5, dispY: 0.5, size: 0.3,
    gesture: 'none', gestureHeldMs: 0, lostForMs: 0, ...over,
  };
}

/** Synthetic 21-point hand. `ext` = [index, middle, ring, pinky] extended? */
export function fakeLandmarks(ext: [boolean, boolean, boolean, boolean], scale = 1, ox = 0, oy = 0): Landmark[] {
  const p = (x: number, y: number): Landmark => ({ x: ox + 0.5 + (x - 0.5) * scale, y: oy + 0.8 + (y - 0.8) * scale, z: 0 });
  const lm: Landmark[] = [p(0.5, 0.8)];
  lm.push(p(0.42, 0.75), p(0.38, 0.7), p(0.35, 0.66), p(0.33, 0.62)); // thumb
  const xs = [0.44, 0.49, 0.54, 0.59];
  xs.forEach((x, i) => {
    lm.push(p(x, 0.62)); // mcp
    lm.push(p(x, 0.52)); // pip
    if (ext[i]) {
      lm.push(p(x, 0.45));
      lm.push(p(x, 0.38)); // tip far from wrist
    } else {
      lm.push(p(x, 0.58));
      lm.push(p(x, 0.64)); // curled: tip back near the palm
    }
  });
  return lm;
}

/** Fixed-timestep driver for logic classes. */
export function step(
  logic: { update(dt: number, h: HandState): void },
  seconds: number,
  h: HandState | ((t: number) => HandState),
  dt = 1 / 60,
): void {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) logic.update(dt, typeof h === 'function' ? h(i * dt) : h);
}

export function gestureHand(g: Gesture, heldMs = 1000): HandState {
  return hand({ gesture: g, gestureHeldMs: heldMs });
}
