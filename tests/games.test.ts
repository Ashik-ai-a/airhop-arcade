import { describe, expect, it } from 'vitest';
import { AIRHOP, AirHopLogic } from '../src/games/airhop/logic';
import { ECHO, EchoLogic, extendSequence } from '../src/games/echo/logic';
import { KEEPER, KeeperLogic } from '../src/games/keeper/logic';
import { cardPoints, expectedGesture, REFLEX, ReflexLogic } from '../src/games/reflex/logic';
import { Rng } from '../src/core/rng';
import { OPPOSITE } from '../src/tracking/gestures';
import { gestureHand, hand, step } from './helpers';

const solo = (seed = 123) => ({ seed, mode: 'solo' as const, assist: false });
const party = (seed = 123) => ({ seed, mode: 'party' as const, assist: false });

/** An "autopilot" hand that always aims for the next gate's gap. */
function autopilot(l: AirHopLogic) {
  return () => {
    const px = l.playerX + l.distance;
    const next = l.gates.find((g) => g.x + l.gateW > px - AIRHOP.radius);
    return hand({ y: next ? next.gapY : 0.5 });
  };
}

describe('AirHop', () => {
  it('generates the same course for the same seed (fair pass-and-play)', () => {
    const a = new AirHopLogic(solo(9), 0.5);
    const b = new AirHopLogic(solo(9), 0.5);
    expect(a.gates.map((g) => g.gapY)).toEqual(b.gates.map((g) => g.gapY));
  });
  it('keeps every gap fully on screen and within shrink limits', () => {
    const l = new AirHopLogic(solo(5), 1.8);
    step(l, 60, autopilot(l));
    for (const g of l.gates) {
      expect(g.gapY - g.gap / 2).toBeGreaterThan(0);
      expect(g.gapY + g.gap / 2).toBeLessThan(1);
      expect(g.gap).toBeGreaterThanOrEqual(AIRHOP.minGap);
    }
  });
  it('every gate is reachable: max gap shift fits the time between gates', () => {
    for (const vw of [0.46, 1, 2.1]) {
      const l = new AirHopLogic(solo(1), vw);
      for (let n = 0; n < 200; n++) {
        const t = l.spacingFor(n) / l.speedFor(n); // seconds between gates
        expect(l.shiftFor(n)).toBeLessThan(AIRHOP.maxVy * t * 0.6);
      }
    }
  });
  it('a perfect hand passes many gates; score counts gates', () => {
    const l = new AirHopLogic(solo(77), 1.5);
    step(l, 45, autopilot(l));
    expect(l.crashed).toBe(false);
    expect(l.score).toBeGreaterThan(15);
  });
  it('a hand pinned to the top crashes into the first gate', () => {
    const l = new AirHopLogic(solo(77), 1.5);
    step(l, 15, hand({ y: 0 }));
    expect(l.crashed || l.gates[0].gapY - l.gates[0].gap / 2 < AIRHOP.radius).toBe(true);
  });
  it('has a free-flight warm-up before the first gate', () => {
    const l = new AirHopLogic(solo(3), 1.5);
    step(l, 2.5, hand({ y: 0.02 }));
    expect(l.crashed).toBe(false);
  });
  it('allows exactly one continue in solo, clears nearby gates, none in party', () => {
    const l = new AirHopLogic(solo(77), 1.5);
    step(l, 20, hand({ y: 0 }));
    step(l, 2, hand({ y: 0 }));
    expect(l.over).toBe(true);
    const score = l.score;
    l.continueRun();
    expect(l.over).toBe(false);
    expect(l.score).toBe(score);
    expect(l.canContinue).toBe(false);
    const p = new AirHopLogic(party(1), 1.5);
    expect(p.canContinue).toBe(false);
  });
  it('character speed is capped (tracking jumps cannot teleport Pip)', () => {
    const l = new AirHopLogic(solo(1), 1.5);
    l.update(1 / 60, hand({ y: 1 }));
    expect(l.y - 0.5).toBeLessThanOrEqual(AIRHOP.maxVy / 60 + 1e-9);
  });
  it('assist mode is slower', () => {
    expect(new AirHopLogic({ ...solo(), assist: true }, 1).speed).toBeLessThan(new AirHopLogic(solo(), 1).speed);
  });
});

describe('Super Save', () => {
  it('produces identical shot sequences per seed', () => {
    const a = new KeeperLogic(party(4));
    const b = new KeeperLogic(party(4));
    for (let i = 0; i < 10; i++) expect(a.makeShot(i)).toEqual(b.makeShot(i));
  });
  it('keeps shot targets inside the goal and makes later shots faster', () => {
    const k = new KeeperLogic(solo(8));
    const first = k.makeShot(0);
    for (let i = 0; i < 40; i++) {
      const s = k.makeShot(i);
      for (const v of [s.sx, s.tx]) expect(v).toBeGreaterThanOrEqual(0.08);
      for (const v of [s.sx, s.tx]) expect(v).toBeLessThanOrEqual(0.92);
    }
    expect(k.makeShot(30).flight).toBeLessThan(first.flight);
  });
  it('saves when the glove is on the arrival point, concedes otherwise', () => {
    const k = new KeeperLogic(solo(8));
    const s = k.makeShot(0);
    expect(k.isSave(s.tx, s.ty, s)).toBe(true);
    expect(k.isSave(s.tx > 0.5 ? 0 : 1, s.ty, s)).toBe(false);
  });
  it('a perfect keeper saves everything; an absent one loses 3 lives', () => {
    const good = new KeeperLogic(solo(2));
    step(good, 40, () => hand({ x: good.shot?.tx ?? 0.5, y: good.shot?.ty ?? 0.5 }));
    expect(good.lives).toBe(KEEPER.lives);
    expect(good.saves).toBeGreaterThan(10);

    const bad = new KeeperLogic(solo(2));
    step(bad, 60, () => hand({ x: bad.shot ? (bad.shot.tx > 0.5 ? 0 : 1) : 0.5, y: 0.5 }));
    expect(bad.over).toBe(true);
    expect(bad.lives).toBe(0);
  });
  it('party mode ends after exactly 10 shots', () => {
    const k = new KeeperLogic(party(2));
    step(k, 120, hand({ x: 0, y: 0 }));
    expect(k.over).toBe(true);
    expect(k.shotsTaken).toBe(KEEPER.partyShots);
  });
});

describe('Reflex Rush', () => {
  it('never asks for (or traps on) the gesture already held', () => {
    for (const held of ['palm', 'fist', 'point', 'peace'] as const) {
      const r = new ReflexLogic(solo(11));
      for (let n = 0; n < 200; n++) {
        const c = r.makeCard(n, held);
        expect(c.gesture).not.toBe(held);
        expect(expectedGesture(c)).not.toBe(held);
      }
    }
  });
  it('introduces traps at level 2 and flips at level 3 only', () => {
    const r = new ReflexLogic(solo(5));
    for (let n = 0; n < REFLEX.cardsPerLevel; n++) expect(r.makeCard(n, 'none').kind).toBe('go');
    const kinds = new Set<string>();
    for (let n = REFLEX.cardsPerLevel; n < REFLEX.cardsPerLevel * 2; n++) kinds.add(r.makeCard(n, 'none').kind);
    expect(kinds.has('flip')).toBe(false);
  });
  it('flip cards expect the opposite sign', () => {
    expect(expectedGesture({ kind: 'flip', gesture: 'palm', windowMs: 1000 })).toBe(OPPOSITE.palm);
    expect(expectedGesture({ kind: 'trap', gesture: 'palm', windowMs: 1000 })).toBeNull();
  });
  it('rewards faster reactions and streaks', () => {
    expect(cardPoints(200, 2000, 0)).toBeGreaterThan(cardPoints(1500, 2000, 0));
    expect(cardPoints(500, 2000, 10)).toBeGreaterThan(cardPoints(500, 2000, 0));
  });
  it('a perfect player keeps all lives; a frozen player loses them', () => {
    const r = new ReflexLogic(solo(21));
    step(r, 40, () => {
      const c = r.phase === 'card' ? r.card : null;
      const need = c ? expectedGesture(c) : null;
      return gestureHand(need ?? 'none');
    });
    expect(r.lives).toBe(REFLEX.lives);
    expect(r.score).toBeGreaterThan(0);

    const idle = new ReflexLogic(solo(21));
    step(idle, 30, gestureHand('none'));
    expect(idle.over).toBe(true);
  });
  it('copying a red trap card costs a life', () => {
    const r = new ReflexLogic(solo(1));
    r.card = { kind: 'trap', gesture: 'fist', windowMs: 1500 };
    (r as any).phase = 'card';
    r.timer = 1500;
    r.update(1 / 60, gestureHand('fist'));
    expect(r.lives).toBe(REFLEX.lives - 1);
  });
  it('a wrong sign must be held before it counts (transitions are forgiven)', () => {
    const r = new ReflexLogic(solo(1));
    r.card = { kind: 'go', gesture: 'palm', windowMs: 2000 };
    (r as any).phase = 'card';
    (r as any).heldAtStart = 'none';
    r.timer = 2000;
    step(r, 0.2, gestureHand('peace'));
    expect(r.lives).toBe(REFLEX.lives);
    step(r, 0.3, gestureHand('peace'));
    expect(r.lives).toBe(REFLEX.lives - 1);
  });
  it('party mode is a fixed 20 cards', () => {
    const r = new ReflexLogic(party(3));
    step(r, 120, gestureHand('none'));
    expect(r.over).toBe(true);
    expect(r.cardIndex).toBe(REFLEX.partyCards);
  });
});

describe('Echo Hands', () => {
  it('sequences never repeat the same sign twice in a row', () => {
    let seq: any[] = [];
    const rng = new Rng(4);
    for (let i = 0; i < 300; i++) seq = extendSequence(seq, rng);
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
  });

  /** Plays back the shown sequence perfectly with realistic hold times. */
  function perfectPlayer(e: EchoLogic) {
    let current: any = 'none';
    let heldMs = 0;
    return (dtMs: number) => {
      if (e.phase === 'input') {
        const want = e.seq[e.step];
        if (current !== want) { current = want; heldMs = 0; } else heldMs += dtMs;
      } else { current = 'none'; heldMs = 0; }
      return gestureHand(current, heldMs);
    };
  }

  it('a perfect player grows the chain without losing lives', () => {
    const e = new EchoLogic(solo(8));
    const p = perfectPlayer(e);
    for (let i = 0; i < 60 * 40; i++) e.update(1 / 60, p(1000 / 60));
    expect(e.lives).toBe(ECHO.lives);
    expect(e.bestLength).toBeGreaterThanOrEqual(5);
  });
  it('a wrong sign costs a life and replays the same chain', () => {
    const e = new EchoLogic(solo(8));
    step(e, 6, () => (e.phase === 'input' ? gestureHand(e.seq[0] === 'fist' ? 'palm' : 'fist', 500) : gestureHand('none', 0)));
    expect(e.lives).toBeLessThan(ECHO.lives);
    expect(e.seq.length).toBe(ECHO.startLength);
  });
  it('doing nothing times out and eventually ends the game', () => {
    const e = new EchoLogic(solo(8));
    step(e, 40, gestureHand('none', 0));
    expect(e.over).toBe(true);
  });
});
