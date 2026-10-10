import { describe, expect, it } from 'vitest';
import { computeCalibration, DEFAULT_CALIBRATION, mapToControl } from '../src/tracking/calibration';
import { LOST_AFTER_MS, TrackingEngine } from '../src/tracking/engine';
import { classifyGesture, GestureStabilizer, palmCenter } from '../src/tracking/gestures';
import type { HandSample, HandSource } from '../src/tracking/types';
import { fakeLandmarks } from './helpers';

describe('classifyGesture', () => {
  it('recognises the four launch gestures', () => {
    expect(classifyGesture(fakeLandmarks([true, true, true, true]))).toBe('palm');
    expect(classifyGesture(fakeLandmarks([false, false, false, false]))).toBe('fist');
    expect(classifyGesture(fakeLandmarks([true, false, false, false]))).toBe('point');
    expect(classifyGesture(fakeLandmarks([true, true, false, false]))).toBe('peace');
  });
  it('is scale and position invariant (near/far hand)', () => {
    expect(classifyGesture(fakeLandmarks([true, true, false, false], 0.4, 0.1, -0.2))).toBe('peace');
    expect(classifyGesture(fakeLandmarks([false, false, false, false], 1.6))).toBe('fist');
  });
  it('returns none for unsupported shapes or missing data', () => {
    expect(classifyGesture(fakeLandmarks([false, true, true, false]))).toBe('none');
    expect(classifyGesture(undefined)).toBe('none');
  });
  it('palm centre ignores finger pose', () => {
    expect(palmCenter(fakeLandmarks([true, true, true, true]))).toEqual(palmCenter(fakeLandmarks([false, false, false, false])));
  });
});

describe('GestureStabilizer', () => {
  it('only switches after the hold time and ignores flicker', () => {
    const s = new GestureStabilizer(120);
    s.update('palm', 0);
    expect(s.update('palm', 100)).toBe('none');
    expect(s.update('palm', 130)).toBe('palm');
    s.update('fist', 200);
    expect(s.update('palm', 240)).toBe('palm'); // 40 ms flicker ignored
    expect(s.update('fist', 300)).toBe('palm');
    expect(s.update('fist', 430)).toBe('fist');
  });
});

describe('calibration mapping', () => {
  it('maps neutral to centre and comfy reach to the edges', () => {
    const cal = computeCalibration({ x: 0.5, y: 0.55 }, { y: 0.3 }, { y: 0.75 }, 0.75);
    expect(mapToControl(0.5, 0.55, cal, 1, 'calibrated').y).toBeCloseTo(0.5);
    expect(mapToControl(0.5, 0.3, cal, 1, 'calibrated').y).toBeCloseTo(0);
    expect(mapToControl(0.5, 0.75, cal, 1, 'calibrated').y).toBeCloseTo(1);
  });
  it('higher sensitivity needs less movement; output is clamped', () => {
    const cal = DEFAULT_CALIBRATION;
    const lo = mapToControl(0.5, 0.4, cal, 0.8, 'calibrated').y;
    const hi = mapToControl(0.5, 0.4, cal, 1.5, 'calibrated').y;
    expect(hi).toBeLessThan(lo);
    expect(mapToControl(0.5, -1, cal, 1, 'calibrated').y).toBe(0);
    expect(mapToControl(2, 2, cal, 1, 'absolute')).toEqual({ x: 1, y: 1 });
  });
  it('guards against a tiny calibration range', () => {
    const cal = computeCalibration({ x: 0.5, y: 0.5 }, { y: 0.49 }, { y: 0.51 });
    expect(cal.up).toBeGreaterThanOrEqual(0.08);
    expect(cal.down).toBeGreaterThanOrEqual(0.08);
  });
});

class FakeSource implements HandSource {
  readonly kind = 'camera' as const;
  stats = { detectMs: 5, trackHz: 30 };
  next: HandSample | null = null;
  async start() {}
  stop() {}
  poll() {
    const s = this.next;
    this.next = null;
    return s;
  }
}

describe('TrackingEngine', () => {
  const sample = (t: number, present = true, y = 0.5): HandSample => ({ t, present, x: 0.5, y, size: 0.3, rawGesture: 'palm' });

  it('bridges short dropouts, then reports lost', () => {
    const e = new TrackingEngine();
    const src = new FakeSource();
    e.setSource(src);
    src.next = sample(1000);
    expect(e.update(1000).present).toBe(true);
    src.next = sample(1100, false);
    expect(e.update(1100).present).toBe(true); // 100 ms gap: still present
    expect(e.update(1000 + LOST_AFTER_MS + 10).present).toBe(false);
  });
  it('holds the last position while briefly lost (no jumps)', () => {
    const e = new TrackingEngine();
    const src = new FakeSource();
    e.setSource(src);
    for (let t = 0; t < 500; t += 33) {
      src.next = sample(t, true, 0.3);
      e.update(t);
    }
    const y = e.state.y;
    src.next = sample(520, false);
    expect(e.update(520).y).toBe(y);
  });
});
