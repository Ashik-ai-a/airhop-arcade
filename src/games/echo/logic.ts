import { Rng } from '../../core/rng';
import { GESTURES, type Gesture, type HandState } from '../../tracking/types';
import type { GameEvent, GameLogic, RunOptions, RunResult } from '../types';

type G = Exclude<Gesture, 'none'>;

export const ECHO = {
  lives: 3,
  startLength: 2,
  confirmMs: 220, // extra hold on top of the tracker's debounce: shows a fill ring
  stepTimeoutMs: 6000,
  showOn: 750,
  showOff: 260,
  minShowOn: 420,
};

/** Grows a sequence by one gesture, never repeating the previous one: each
 *  input is then a visible *change* of hand shape, which is far easier to
 *  detect reliably than "hold the same sign twice". */
export function extendSequence(seq: G[], rng: Rng): G[] {
  const prev = seq[seq.length - 1];
  const options = GESTURES.filter((g) => g !== prev);
  return [...seq, rng.pick(options)];
}

type Phase = 'intro' | 'show' | 'input' | 'success' | 'fail';

export class EchoLogic implements GameLogic {
  phase: Phase = 'intro';
  timer = 900;
  seq: G[] = [];
  /** Index of the sequence step being shown (show phase) or expected (input phase). */
  step = 0;
  showLit = false;
  lives = ECHO.lives;
  bestLength = 0;
  inputs = 0;
  mistakes = 0;
  continued = false;
  lastAccepted: Gesture = 'none';
  confirmProgress = 0; // 0..1 for the UI ring
  private stepTimer = 0;
  private rng: Rng;
  private events: GameEvent[] = [];
  private pace: number;

  constructor(private opts: RunOptions) {
    this.rng = new Rng(opts.seed);
    this.pace = opts.assist ? 1.5 : 1;
    for (let i = 0; i < ECHO.startLength; i++) this.seq = extendSequence(this.seq, this.rng);
  }

  get over(): boolean {
    return this.lives <= 0 && this.phase === 'fail' && this.timer <= 0;
  }
  get canContinue() {
    return this.opts.mode === 'solo' && !this.continued;
  }
  get showOnMs() {
    return Math.max(ECHO.minShowOn, ECHO.showOn - (this.seq.length - 2) * 30) * this.pace;
  }

  update(dt: number, hand: HandState): void {
    if (this.over) return;
    const ms = dt * 1000;
    this.timer -= ms;
    switch (this.phase) {
      case 'intro':
        if (this.timer <= 0) this.beginShow();
        break;
      case 'show':
        if (this.timer > 0) break;
        if (this.showLit) {
          this.showLit = false;
          this.timer = ECHO.showOff * this.pace;
          this.step++;
          if (this.step >= this.seq.length) this.beginInput(hand.gesture);
        } else {
          this.showLit = true;
          this.timer = this.showOnMs;
          this.events.push({ type: 'show', text: this.seq[this.step] });
        }
        break;
      case 'input':
        this.handleInput(hand, ms);
        break;
      case 'success':
        if (this.timer <= 0) {
          this.seq = extendSequence(this.seq, this.rng);
          this.beginShow();
        }
        break;
      case 'fail':
        if (this.timer <= 0 && this.lives > 0) this.beginShow();
        break;
    }
  }

  private beginShow(): void {
    this.phase = 'show';
    this.step = 0;
    this.showLit = false;
    this.timer = 450;
  }

  private beginInput(held: Gesture): void {
    this.phase = 'input';
    this.step = 0;
    this.stepTimer = 0;
    this.confirmProgress = 0;
    // A gesture already being held when input opens is only accepted if it
    // is the right first step; otherwise it is ignored (not a mistake).
    this.lastAccepted = held === this.seq[0] ? 'none' : held;
    this.events.push({ type: 'yourTurn' });
  }

  private handleInput(hand: HandState, ms: number): void {
    this.stepTimer += ms;
    const g = hand.gesture;
    if (g !== 'none' && g !== this.lastAccepted) {
      // The tracker already debounced ~120 ms; require a short extra hold.
      this.confirmProgress = Math.min(1, hand.gestureHeldMs / ECHO.confirmMs);
      if (hand.gestureHeldMs >= ECHO.confirmMs) {
        this.lastAccepted = g;
        this.inputs++;
        this.confirmProgress = 0;
        this.stepTimer = 0;
        if (g === this.seq[this.step]) {
          this.events.push({ type: 'good', text: g });
          this.step++;
          if (this.step >= this.seq.length) {
            this.bestLength = Math.max(this.bestLength, this.seq.length);
            this.phase = 'success';
            this.timer = 800;
            this.events.push({ type: 'roundClear', text: `${this.seq.length} in a row!` });
          }
        } else {
          this.fail('Oops — wrong sign');
        }
        return;
      }
    } else {
      this.confirmProgress = 0;
    }
    if (this.stepTimer > ECHO.stepTimeoutMs * this.pace) this.fail('Out of time');
  }

  private fail(text: string): void {
    this.lives--;
    this.mistakes++;
    this.phase = 'fail';
    this.timer = 1300;
    this.events.push({ type: 'bad', text: this.lives > 0 ? `${text} — watch again` : text });
  }

  continueRun(): void {
    if (!this.canContinue) return;
    this.continued = true;
    this.lives = 1;
    this.phase = 'intro';
    this.timer = 900;
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  result(): RunResult {
    return { score: this.bestLength, sparks: this.bestLength * 2, stats: { bestLength: this.bestLength, inputs: this.inputs, mistakes: this.mistakes } };
  }

  hud() {
    return { score: this.bestLength, label: 'best chain', lives: this.lives, maxLives: ECHO.lives, extra: `Length ${this.seq.length}` };
  }
}
