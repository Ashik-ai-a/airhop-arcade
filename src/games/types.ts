import type { HandState } from '../tracking/types';

export type GameId = 'airhop' | 'keeper' | 'reflex' | 'echo';
export type PlayMode = 'solo' | 'party' | 'daily';

export interface RunOptions {
  seed: number;
  mode: PlayMode;
  /** Relaxed pace (accessibility). Records are kept separately. */
  assist: boolean;
}

export interface RunResult {
  score: number;
  sparks: number;
  stats: Record<string, number>;
}

export type GameEventType =
  | 'pass' | 'spark' | 'crash' | 'save' | 'goal' | 'good' | 'bad'
  | 'rule' | 'level' | 'shot' | 'show' | 'yourTurn' | 'roundClear';

export interface GameEvent {
  type: GameEventType;
  text?: string;
}

/** Pure game rules: no DOM, no canvas, deterministic for a given seed. */
export interface GameLogic {
  /** @param dt seconds since last update (already clamped by the runner) */
  update(dt: number, hand: HandState): void;
  readonly over: boolean;
  result(): RunResult;
  /** One rewarded-ad continue per run, solo mode only. */
  readonly canContinue: boolean;
  continueRun(): void;
  /** Events since the last drain (used for sound, haptics, achievements). */
  drainEvents(): GameEvent[];
  /** Short status line for the HUD, e.g. "Hearts 2". */
  hud(): { score: number; label: string; lives?: number; maxLives?: number; extra?: string };
}

export interface DrawOptions {
  cameraBg: boolean;
  charOpacity: number;
  highContrast: boolean;
  reducedMotion: boolean;
  skin: string;
  time: number;
}

export interface GameRun {
  logic: GameLogic;
  draw(ctx: CanvasRenderingContext2D, w: number, h: number, hand: HandState, o: DrawOptions): void;
}

export interface GameDef {
  id: GameId;
  name: string;
  tagline: string;
  color: string;
  /** 'position' games use hand location; 'gesture' games use hand shape. */
  controls: 'position' | 'gesture';
  steps: string[];
  scoreLabel: string;
  partyRule: string;
  create(opts: RunOptions): GameRun;
}
