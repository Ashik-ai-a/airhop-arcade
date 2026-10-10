import { clamp } from '../../core/math';
import { Rng } from '../../core/rng';
import type { HandState } from '../../tracking/types';
import type { GameEvent, GameLogic, RunOptions, RunResult } from '../types';

/** Goal space: x,y in 0..1 across the goal mouth (y=0 crossbar, y=1 ground).
 *  Distances use goal width as the unit; `aspect` = goal height / width. */
export const KEEPER = {
  lives: 3,
  partyShots: 10,
  windup: 0.85, // s: shooter telegraph before the kick
  rest: 0.75, // s: pause between shots
  startFlight: 1.35,
  minFlight: 0.6,
  flightStep: 0.045,
  startGlove: 0.17,
  minGlove: 0.12,
};

export type ShotKind = 'straight' | 'curve' | 'dip' | 'fake';

export interface Shot {
  kind: ShotKind;
  /** Aim at kick time. */
  sx: number;
  sy: number;
  /** Where the ball actually arrives. Differs from (sx,sy) for curve/dip. */
  tx: number;
  ty: number;
  /** Fake shots show a misleading telegraph direction. */
  hintX: number;
  flight: number;
}

type Phase = 'rest' | 'windup' | 'flight' | 'outcome';

export function shotAt(p: number, s: Shot): { x: number; y: number } {
  // Ball position in goal space over flight progress p (0..1); curve shots
  // bend late, which is what makes them readable but tricky.
  const bend = p * p;
  return { x: s.sx + (s.tx - s.sx) * bend, y: s.sy + (s.ty - s.sy) * bend };
}

export class KeeperLogic implements GameLogic {
  phase: Phase = 'rest';
  timer = 0.6;
  shot: Shot | null = null;
  shotsTaken = 0;
  saves = 0;
  streak = 0;
  bestStreak = 0;
  lives = KEEPER.lives;
  lastOutcome: 'save' | 'goal' | null = null;
  gloveX = 0.5;
  gloveY = 0.5;
  continued = false;
  private rng: Rng;
  private events: GameEvent[] = [];
  private pace: number;

  constructor(private opts: RunOptions, public aspect = 0.6) {
    this.rng = new Rng(opts.seed);
    this.pace = opts.assist ? 1.35 : 1;
  }

  get party(): boolean {
    return this.opts.mode !== 'solo';
  }

  get over(): boolean {
    if (this.phase !== 'rest' && this.phase !== 'outcome') return false;
    if (this.party) return this.shotsTaken >= KEEPER.partyShots && this.phase === 'rest';
    return this.lives <= 0 && this.phase === 'rest';
  }

  get canContinue(): boolean {
    return this.opts.mode === 'solo' && !this.continued;
  }

  get gloveRadius(): number {
    return Math.max(KEEPER.minGlove, KEEPER.startGlove - this.shotsTaken * 0.002);
  }

  /** Difficulty is driven by shot number, so every player faces the same
   *  sequence in pass-and-play / daily mode. */
  makeShot(n: number): Shot {
    const r = this.rng;
    const level = Math.floor(n / 4);
    const kinds: ShotKind[] = ['straight'];
    if (level >= 1) kinds.push('curve');
    if (level >= 2) kinds.push('dip');
    if (level >= 3) kinds.push('fake');
    const kind = n < 3 ? 'straight' : r.pick(kinds);
    const sx = r.range(0.1, 0.9);
    const sy = r.range(0.15, 0.88);
    let tx = sx;
    let ty = sy;
    if (kind === 'curve') tx = clamp(sx + (sx < 0.5 ? 1 : -1) * r.range(0.2, 0.35), 0.08, 0.92);
    if (kind === 'dip') ty = clamp(sy + r.range(0.25, 0.4) * (sy < 0.5 ? 1 : -1), 0.12, 0.9);
    const hintX = kind === 'fake' ? clamp(1 - sx + r.range(-0.1, 0.1), 0.1, 0.9) : sx;
    const flight = Math.max(KEEPER.minFlight, KEEPER.startFlight - n * KEEPER.flightStep) * this.pace;
    return { kind, sx, sy, tx, ty, hintX, flight };
  }

  update(dt: number, hand: HandState): void {
    this.gloveX = clamp(hand.x, 0, 1);
    this.gloveY = clamp(hand.y, 0, 1);
    if (this.over) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    switch (this.phase) {
      case 'rest':
        this.shot = this.makeShot(this.shotsTaken);
        this.phase = 'windup';
        this.timer = KEEPER.windup * this.pace;
        break;
      case 'windup':
        this.phase = 'flight';
        this.timer = this.shot!.flight;
        this.events.push({ type: 'shot' });
        break;
      case 'flight':
        this.resolve();
        this.phase = 'outcome';
        this.timer = 0.55;
        break;
      case 'outcome':
        this.phase = 'rest';
        this.timer = KEEPER.rest * this.pace;
        break;
    }
  }

  isSave(gx: number, gy: number, s: Shot): boolean {
    const dx = gx - s.tx;
    const dy = (gy - s.ty) * this.aspect;
    return Math.hypot(dx, dy) <= this.gloveRadius;
  }

  private resolve(): void {
    const s = this.shot!;
    this.shotsTaken++;
    if (this.isSave(this.gloveX, this.gloveY, s)) {
      this.saves++;
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.lastOutcome = 'save';
      this.events.push({ type: 'save', text: this.streak >= 3 ? `${this.streak} in a row!` : 'Save!' });
    } else {
      this.streak = 0;
      if (!this.party) this.lives--;
      this.lastOutcome = 'goal';
      this.events.push({ type: 'goal' });
    }
  }

  /** Flight progress 0..1 (for rendering). */
  get progress(): number {
    if (this.phase !== 'flight' || !this.shot) return this.phase === 'outcome' ? 1 : 0;
    return clamp(1 - this.timer / this.shot.flight, 0, 1);
  }

  continueRun(): void {
    if (!this.canContinue) return;
    this.continued = true;
    this.lives = 1;
    this.phase = 'rest';
    this.timer = 1;
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): RunResult {
    return { score: this.saves, sparks: this.saves, stats: { saves: this.saves, shots: this.shotsTaken, bestStreak: this.bestStreak } };
  }

  hud() {
    return this.party
      ? { score: this.saves, label: 'saves', extra: `Shot ${Math.min(this.shotsTaken + 1, KEEPER.partyShots)}/${KEEPER.partyShots}` }
      : { score: this.saves, label: 'saves', lives: this.lives, maxLives: KEEPER.lives };
  }
}
