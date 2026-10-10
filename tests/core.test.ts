import { describe, expect, it } from 'vitest';
import { approach, circleRect } from '../src/core/math';
import { OneEuroFilter } from '../src/core/oneEuro';
import { hashString, localDateKey, Rng } from '../src/core/rng';

describe('Rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(Array.from({ length: 5 }, () => b.next()));
  });
  it('differs across seeds and stays in [0,1)', () => {
    expect(new Rng(1).next()).not.toEqual(new Rng(2).next());
    const r = new Rng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('int is inclusive and bounded', () => {
    const r = new Rng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(r.int(1, 3));
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });
});

describe('hash / dates', () => {
  it('hashString is stable', () => expect(hashString('abc')).toBe(hashString('abc')));
  it('localDateKey formats YYYY-MM-DD', () => expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05'));
});

describe('math', () => {
  it('approach caps the step', () => {
    expect(approach(0, 1, 0.25)).toBe(0.25);
    expect(approach(0.9, 1, 0.25)).toBe(1);
    expect(approach(1, 0, 0.25)).toBe(0.75);
  });
  it('circleRect overlap', () => {
    expect(circleRect(0, 0, 1, 0.5, -0.5, 1, 1)).toBe(true);
    expect(circleRect(0, 0, 0.4, 0.5, -0.5, 1, 1)).toBe(false);
  });
});

describe('OneEuroFilter', () => {
  // Parameters used by the tracking engine.
  const make = () => new OneEuroFilter(0.8, 1.0);
  it('reduces jitter on a still hand', () => {
    const f = make();
    const r = new Rng(9);
    let maxDev = 0;
    for (let i = 0; i < 120; i++) {
      const raw = 0.5 + (r.next() - 0.5) * 0.04; // ±2% noise
      const out = f.filter(raw, i / 30);
      if (i > 20) maxDev = Math.max(maxDev, Math.abs(out - 0.5));
    }
    expect(maxDev).toBeLessThan(0.012);
  });
  it('follows a fast move closely (low lag)', () => {
    const f = make();
    for (let i = 0; i < 30; i++) f.filter(0.2, i / 30);
    let out = 0;
    for (let i = 30; i < 33; i++) out = f.filter(0.8, i / 30); // ~100 ms after a big jump at 30 Hz
    expect((out - 0.2) / 0.6).toBeGreaterThan(0.85);
  });
});
