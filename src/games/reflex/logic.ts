import { Rng } from '../../core/rng';
import { OPPOSITE } from '../../tracking/gestures';
import { GESTURES, type Gesture, type HandState } from '../../tracking/types';
import type { GameEvent, GameLogic, RunOptions, RunResult } from '../types';

export type CardKind = 'go' | 'trap' | 'flip';
type G = Exclude<Gesture, 'none'>;

export interface Card {
  kind: CardKind;
  gesture: G;
  windowMs: number;
}

export const REFLEX = {
  lives: 3,
  partyCards: 20,
  cardsPerLevel: 8,
  startWindow: 2300,
  minWindow: 950,
  windowStep: 170,
  wrongHoldMs: 350, // a wrong gesture must persist this long to count (ignores transitions)
  gapMin: 450,
  gapMax: 1000,
};

/** What the player must show for a card (flip = the opposite gesture). */
export function expectedGesture(c: Card): G | null {
  if (c.kind === 'trap') return null;
  return c.kind === 'flip' ? OPPOSITE[c.gesture] : c.gesture;
}

export function cardPoints(reactionMs: number, windowMs: number, streak: number): number {
  const speed = Math.max(0, 1 - reactionMs / windowMs);
  const mult = Math.min(3, 1 + Math.floor(streak / 5) * 0.5);
  return Math.round((100 + 100 * speed) * mult);
}

type Phase = 'gap' | 'card' | 'feedback';

export class ReflexLogic implements GameLogic {
  phase: Phase = 'gap';
  timer = 1200; // ms
  card: Card | null = null;
  cardIndex = 0;
  score = 0;
  streak = 0;
  bestStreak = 0;
  lives = REFLEX.lives;
  hits = 0;
  misses = 0;
  reactionSum = 0;
  reactionCount = 0;
  fastest = Infinity;
  lastFeedback: { ok: boolean; text: string } | null = null;
  continued = false;
  private elapsed = 0;
  private heldAtStart: Gesture = 'none';
  private wrongSince: number | null = null;
  private rulesSeen = new Set<CardKind>();
  private rng: Rng;
  private events: GameEvent[] = [];
  private windowScale: number;

  constructor(private opts: RunOptions) {
    this.rng = new Rng(opts.seed);
    this.windowScale = opts.assist ? 1.5 : 1;
  }

  get party() {
    return this.opts.mode !== 'solo';
  }
  get level() {
    return Math.floor(this.cardIndex / REFLEX.cardsPerLevel) + 1;
  }
  get over(): boolean {
    if (this.phase !== 'gap') return false;
    return this.party ? this.cardIndex >= REFLEX.partyCards : this.lives <= 0;
  }
  get canContinue() {
    return this.opts.mode === 'solo' && !this.continued;
  }

  /** Never ask for the gesture the player is already holding — the answer
   *  must be a deliberate change, so pre-holding can't be exploited. */
  makeCard(n: number, held: Gesture): Card {
    const level = Math.floor(n / REFLEX.cardsPerLevel) + 1;
    const r = this.rng;
    let kind: CardKind = 'go';
    const roll = r.next();
    if (level >= 3 && roll < 0.22) kind = 'flip';
    else if (level >= 2 && roll < 0.5 && roll >= 0.22) kind = 'trap';
    const windowMs = Math.max(REFLEX.minWindow, REFLEX.startWindow - (level - 1) * REFLEX.windowStep) * this.windowScale;
    const options = GESTURES.filter((g) => {
      const need = kind === 'flip' ? OPPOSITE[g] : g;
      return need !== held && g !== held;
    });
    return { kind, gesture: r.pick(options), windowMs };
  }

  update(dt: number, hand: HandState): void {
    if (this.over) return;
    const ms = dt * 1000;
    this.timer -= ms;
    if (this.phase === 'gap') {
      if (this.timer <= 0) this.startCard(hand.gesture);
      return;
    }
    if (this.phase === 'feedback') {
      if (this.timer <= 0) {
        this.phase = 'gap';
        this.timer = this.rng.range(REFLEX.gapMin, REFLEX.gapMax);
      }
      return;
    }
    // phase === 'card'
    const c = this.card!;
    this.elapsed += ms;
    const g = hand.gesture;
    const need = expectedGesture(c);
    if (c.kind === 'trap') {
      if (g === c.gesture) return this.finish(false, 'Trap! Don’t copy red cards');
      if (this.timer <= 0) return this.finish(true, 'Not fooled!', 50);
      return;
    }
    if (g === need) {
      return this.finish(true, `${Math.round(this.elapsed)} ms`, cardPoints(this.elapsed, c.windowMs, this.streak));
    }
    if (g !== 'none' && g !== this.heldAtStart) {
      this.wrongSince ??= this.elapsed;
      if (this.elapsed - this.wrongSince >= REFLEX.wrongHoldMs) return this.finish(false, 'Wrong sign');
    } else {
      this.wrongSince = null;
    }
    if (this.timer <= 0) this.finish(false, 'Too slow');
  }

  private startCard(held: Gesture): void {
    this.card = this.makeCard(this.cardIndex, held);
    this.heldAtStart = held;
    this.wrongSince = null;
    this.elapsed = 0;
    this.timer = this.card.windowMs;
    this.phase = 'card';
    if (!this.rulesSeen.has(this.card.kind)) {
      this.rulesSeen.add(this.card.kind);
      if (this.card.kind === 'trap') this.events.push({ type: 'rule', text: 'NEW: red card = DON’T do it!' });
      if (this.card.kind === 'flip') this.events.push({ type: 'rule', text: 'NEW: purple card = do the OPPOSITE' });
    }
  }

  private finish(ok: boolean, text: string, points = 0): void {
    const c = this.card!;
    this.cardIndex++;
    if (ok) {
      this.score += points;
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.hits++;
      if (c.kind !== 'trap') {
        this.reactionSum += this.elapsed;
        this.reactionCount++;
        this.fastest = Math.min(this.fastest, this.elapsed);
      }
      this.events.push({ type: 'good', text });
    } else {
      this.streak = 0;
      this.misses++;
      if (!this.party) this.lives--;
      this.events.push({ type: 'bad', text });
    }
    if (this.cardIndex % REFLEX.cardsPerLevel === 0) this.events.push({ type: 'level', text: `Level ${this.level}` });
    this.lastFeedback = { ok, text };
    this.phase = 'feedback';
    this.timer = 550;
  }

  continueRun(): void {
    if (!this.canContinue) return;
    this.continued = true;
    this.lives = 1;
    this.phase = 'gap';
    this.timer = 1200;
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  get avgReaction(): number {
    const n = this.reactionCount;
    return n ? this.reactionSum / n : 0;
  }

  result(): RunResult {
    return {
      score: this.score,
      sparks: Math.floor(this.score / 200),
      stats: {
        cards: this.cardIndex, hits: this.hits, misses: this.misses, bestStreak: this.bestStreak,
        fastestMs: Number.isFinite(this.fastest) ? Math.round(this.fastest) : 0,
        accuracy: this.cardIndex ? Math.round((this.hits / this.cardIndex) * 100) : 0,
      },
    };
  }

  hud() {
    return this.party
      ? { score: this.score, label: 'pts', extra: `Card ${Math.min(this.cardIndex + 1, REFLEX.partyCards)}/${REFLEX.partyCards}` }
      : { score: this.score, label: 'pts', lives: this.lives, maxLives: REFLEX.lives, extra: `Lv ${this.level}` };
  }
}
