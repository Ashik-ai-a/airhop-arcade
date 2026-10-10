import { approach, circleRect, clamp } from '../../core/math';
import { Rng } from '../../core/rng';
import type { HandState } from '../../tracking/types';
import type { GameEvent, GameLogic, RunOptions, RunResult } from '../types';

/** World units: screen height = 1. All tuning lives here. */
export const AIRHOP = {
  playerX: 0.32,
  radius: 0.034,
  hitboxScale: 0.8, // forgiving collisions feel fairer than pixel-perfect ones
  maxVy: 1.7, // max vertical speed (units/s): prevents teleporting on tracking jumps
  follow: 14, // how quickly Pip closes the gap to the hand (1/s)
  startSpeed: 0.36,
  speedPerGate: 0.011,
  maxSpeed: 0.74,
  gateWidth: 0.13,
  startGap: 0.4,
  gapShrink: 0.006,
  minGap: 0.25,
  startSpacing: 0.78,
  minSpacing: 0.6,
  firstGateAt: 1.5, // ~4s of free flight to get used to the controls
  maxShift: 0.22,
  maxShiftLate: 0.42,
  invulnAfterContinue: 1.6,
};

export interface Gate {
  x: number;
  gapY: number; // gap centre
  gap: number; // gap height
  passed: boolean;
}

export interface Spark {
  x: number;
  y: number;
  taken: boolean;
}

export class AirHopLogic implements GameLogic {
  y = 0.5;
  vy = 0;
  distance = 0;
  speed: number;
  gates: Gate[] = [];
  sparks: Spark[] = [];
  score = 0;
  sparksTaken = 0;
  crashed = false;
  crashTimer = 0;
  invuln = 0;
  continued = false;
  private nextGateX: number;
  private lastGapY = 0.5;
  private gatesSpawned = 0;
  private rng: Rng;
  private events: GameEvent[] = [];
  private paceScale: number;
  /** Horizontal scale: narrow (portrait) screens compress all horizontal
   *  distances and speed equally, so time-to-react between gates is identical
   *  in portrait and landscape. */
  readonly hScale: number;
  readonly playerX: number;
  readonly gateW: number;

  constructor(private opts: RunOptions, public viewWidth = 0.6) {
    this.rng = new Rng(opts.seed);
    this.paceScale = opts.assist ? 0.75 : 1;
    this.hScale = clamp(viewWidth, 0.55, 1);
    this.playerX = Math.min(AIRHOP.playerX, viewWidth * 0.28);
    this.gateW = AIRHOP.gateWidth * this.hScale;
    this.speed = this.speedFor(0);
    this.nextGateX = this.playerX + AIRHOP.firstGateAt * this.hScale;
    this.fillGates();
  }

  speedFor(score: number): number {
    return Math.min(AIRHOP.maxSpeed, AIRHOP.startSpeed + score * AIRHOP.speedPerGate) * this.paceScale * this.hScale;
  }

  get over(): boolean {
    return this.crashed && this.crashTimer > 0.9;
  }

  get canContinue(): boolean {
    return this.opts.mode === 'solo' && !this.continued;
  }

  /** Difficulty as a function of gates spawned (not time) so it is identical
   *  for every player on the same seed. */
  gapFor(n: number): number {
    return Math.max(AIRHOP.minGap, AIRHOP.startGap - n * AIRHOP.gapShrink);
  }
  spacingFor(n: number): number {
    return Math.max(AIRHOP.minSpacing, AIRHOP.startSpacing - n * 0.006) * this.hScale;
  }
  shiftFor(n: number): number {
    return Math.min(AIRHOP.maxShiftLate, AIRHOP.maxShift + n * 0.008);
  }

  private fillGates(): void {
    const horizon = this.playerX + Math.max(this.viewWidth, 1) + 1.2;
    while (this.nextGateX < horizon + this.distance) {
      const n = this.gatesSpawned++;
      const gap = this.gapFor(n);
      const margin = gap / 2 + 0.06;
      const shift = this.shiftFor(n);
      const gapY = clamp(this.lastGapY + this.rng.range(-shift, shift), margin, 1 - margin);
      this.lastGapY = gapY;
      this.gates.push({ x: this.nextGateX, gapY, gap, passed: false });
      // Sparks: usually in the gap, sometimes a risky detour between gates.
      if (this.rng.chance(0.55)) this.sparks.push({ x: this.nextGateX + this.gateW / 2, y: gapY, taken: false });
      const spacing = this.spacingFor(n);
      if (this.rng.chance(0.3)) {
        this.sparks.push({ x: this.nextGateX + spacing / 2 + this.gateW / 2, y: this.rng.range(0.15, 0.85), taken: false });
      }
      this.nextGateX += spacing;
    }
  }

  update(dt: number, hand: HandState): void {
    if (this.crashed) {
      this.crashTimer += dt;
      this.vy += 2.2 * dt;
      this.y = Math.min(1.2, this.y + this.vy * dt);
      return;
    }
    this.invuln = Math.max(0, this.invuln - dt);
    // Follow the hand with an exponential approach capped at maxVy.
    const target = clamp(hand.y, AIRHOP.radius, 1 - AIRHOP.radius);
    const desired = (target - this.y) * AIRHOP.follow;
    const prevY = this.y;
    this.y = approach(this.y, target, Math.min(Math.abs(desired), AIRHOP.maxVy) * dt);
    this.vy = (this.y - prevY) / Math.max(dt, 1e-4);

    this.distance += this.speed * dt;
    const px = this.playerX + this.distance; // player in world x
    const r = AIRHOP.radius * AIRHOP.hitboxScale;

    for (const g of this.gates) {
      if (!g.passed && g.x + this.gateW < px - r) {
        g.passed = true;
        this.score++;
        this.speed = this.speedFor(this.score);
        this.events.push({ type: 'pass' });
        if (this.score % 10 === 0) this.events.push({ type: 'level', text: `${this.score}!` });
      }
      if (this.invuln <= 0 && this.hitsGate(px, this.y, r, g)) {
        this.crashed = true;
        this.vy = -0.6;
        this.events.push({ type: 'crash' });
        return;
      }
    }
    for (const s of this.sparks) {
      if (!s.taken && Math.hypot(s.x - px, s.y - this.y) < AIRHOP.radius + 0.035) {
        s.taken = true;
        this.sparksTaken++;
        this.events.push({ type: 'spark' });
      }
    }
    // Drop off-screen objects, spawn ahead.
    const left = this.distance - 0.5;
    this.gates = this.gates.filter((g) => g.x > left);
    this.sparks = this.sparks.filter((s) => s.x > left && !s.taken);
    this.fillGates();
  }

  hitsGate(px: number, py: number, r: number, g: Gate): boolean {
    const top = g.gapY - g.gap / 2;
    const bottom = g.gapY + g.gap / 2;
    return circleRect(px, py, r, g.x, -1, this.gateW, top + 1) || circleRect(px, py, r, g.x, bottom, this.gateW, 2);
  }

  continueRun(): void {
    if (!this.canContinue) return;
    this.continued = true;
    this.crashed = false;
    this.crashTimer = 0;
    this.vy = 0;
    this.y = clamp(this.y, 0.2, 0.8);
    const px = this.playerX + this.distance;
    // Clear the gates around the player so the restart is fair.
    this.gates = this.gates.filter((g) => g.x > px + 0.9 || g.x + this.gateW < px - 0.2);
    this.invuln = AIRHOP.invulnAfterContinue;
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): RunResult {
    return { score: this.score, sparks: this.sparksTaken, stats: { gates: this.score, sparks: this.sparksTaken } };
  }

  hud() {
    return { score: this.score, label: 'gates', extra: `✦ ${this.sparksTaken}` };
  }
}
