import { hashString, localDateKey } from '../core/rng';
import type { GameId, PlayMode, RunResult } from '../games/types';
import type { Profile } from './profile';

// ---------- Achievements ----------
export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_flight', name: 'First Flight', desc: 'Finish your first AirHop run' },
  { id: 'airhop_10', name: 'Breezy', desc: 'Fly through 10 gates in one run' },
  { id: 'airhop_25', name: 'Sky Skipper', desc: 'Fly through 25 gates in one run' },
  { id: 'airhop_50', name: 'Cloud Legend', desc: 'Fly through 50 gates in one run' },
  { id: 'keeper_10', name: 'Safe Hands', desc: 'Make 10 saves in one Super Save run' },
  { id: 'keeper_streak_6', name: 'Brick Wall', desc: '6 saves in a row' },
  { id: 'reflex_streak_10', name: 'In The Zone', desc: '10 correct cards in a row in Reflex Rush' },
  { id: 'reflex_fast', name: 'Lightning', desc: 'React in under 600 ms' },
  { id: 'echo_6', name: 'Good Memory', desc: 'Repeat a 6-sign chain in Echo Hands' },
  { id: 'echo_10', name: 'Elephant Brain', desc: 'Repeat a 10-sign chain in Echo Hands' },
  { id: 'all_games', name: 'Explorer', desc: 'Play every game at least once' },
  { id: 'new_record', name: 'Better Than Before', desc: 'Beat one of your own records' },
  { id: 'daily_1', name: 'Daily Hopper', desc: 'Complete a daily challenge' },
  { id: 'daily_5', name: 'Regular', desc: 'Complete 5 daily challenges (any days)' },
  { id: 'party_3', name: 'Party Host', desc: 'Finish a pass-and-play game with 3+ players' },
];

export interface RunContext {
  gameId: GameId;
  mode: PlayMode;
  result: RunResult;
  newRecord: boolean;
  partyPlayers?: number;
}

/** Returns ids of achievements newly earned by this run (pure). */
export function evaluateAchievements(p: Profile, run: RunContext): string[] {
  const has = (id: string) => id in p.achievements;
  const out: string[] = [];
  const add = (id: string, cond: boolean) => { if (cond && !has(id) && !out.includes(id)) out.push(id); };
  const s = run.result.stats;
  if (run.gameId === 'airhop') {
    add('first_flight', true);
    add('airhop_10', run.result.score >= 10);
    add('airhop_25', run.result.score >= 25);
    add('airhop_50', run.result.score >= 50);
  }
  if (run.gameId === 'keeper') {
    add('keeper_10', run.result.score >= 10);
    add('keeper_streak_6', (s.bestStreak ?? 0) >= 6);
  }
  if (run.gameId === 'reflex') {
    add('reflex_streak_10', (s.bestStreak ?? 0) >= 10);
    add('reflex_fast', (s.fastestMs ?? 0) > 0 && s.fastestMs < 600);
  }
  if (run.gameId === 'echo') {
    add('echo_6', run.result.score >= 6);
    add('echo_10', run.result.score >= 10);
  }
  const played = new Set(Object.keys(p.plays));
  played.add(run.gameId);
  add('all_games', ['airhop', 'keeper', 'reflex', 'echo'].every((g) => played.has(g)));
  add('new_record', run.newRecord);
  add('party_3', run.mode === 'party' && (run.partyPlayers ?? 0) >= 3);
  return out;
}

// ---------- Records ----------
/** Records solo + daily runs (party turns also count for the active player's
 *  device-wide record). Assist-pace runs are kept separately for fairness. */
export function recordBest(p: Profile, gameId: GameId, score: number, assist: boolean): { newRecord: boolean; previous: number } {
  const slot = assist ? 'assist' : 'std';
  const entry = (p.bests[gameId] ??= {});
  const previous = entry[slot] ?? 0;
  const newRecord = score > previous && previous > 0;
  if (score > previous) entry[slot] = score;
  return { newRecord, previous };
}

// ---------- Daily challenge ----------
export interface DailyChallenge {
  date: string;
  gameId: GameId;
  seed: number;
  target: number;
  text: string;
}

const DAILY_GAMES: GameId[] = ['airhop', 'keeper', 'reflex', 'echo'];

/** Same challenge for everyone on a given calendar day; no server needed. */
export function dailyChallenge(date = localDateKey()): DailyChallenge {
  const seed = hashString(`airhop-daily-${date}`);
  const gameId = DAILY_GAMES[seed % DAILY_GAMES.length];
  const tier = (seed >>> 8) % 3;
  switch (gameId) {
    case 'airhop':
      return { date, gameId, seed, target: 12 + tier * 4, text: `Fly through ${12 + tier * 4} gates` };
    case 'keeper':
      return { date, gameId, seed, target: 6 + tier, text: `Save ${6 + tier} of 10 shots` };
    case 'reflex':
      return { date, gameId, seed, target: 2000 + tier * 400, text: `Score ${2000 + tier * 400} in 20 cards` };
    default:
      return { date, gameId, seed, target: 5 + tier, text: `Repeat a ${5 + tier}-sign chain` };
  }
}

export const DAILY_REWARD = 50;

export function isDailyDone(p: Profile, date = localDateKey()): boolean {
  return p.daily.completed.includes(date);
}

/** Days played in the last 7 — shown as encouragement only. Missing a day is
 *  never penalised and there is no streak to "lose". */
export function daysThisWeek(p: Profile, today = new Date()): number {
  const keys = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    keys.add(localDateKey(d));
  }
  return p.daily.completed.filter((k) => keys.has(k)).length;
}

// ---------- Cosmetics ----------
export interface Skin {
  id: string;
  name: string;
  body: string;
  wing: string;
  cost?: number; // sparks
  achievement?: string; // or unlocked by achievement
}

export const SKINS: Skin[] = [
  { id: 'pip', name: 'Pip', body: '#ffd166', wing: '#7bdff2' },
  { id: 'mint', name: 'Minty', body: '#8ef6c4', wing: '#ffffff', cost: 60 },
  { id: 'berry', name: 'Berry', body: '#ff7aa8', wing: '#ffd6e5', cost: 150 },
  { id: 'dusk', name: 'Dusk', body: '#9d8cff', wing: '#ffcf70', cost: 300 },
  { id: 'ember', name: 'Ember', body: '#ff8a4c', wing: '#ffe08a', cost: 500 },
  { id: 'golden', name: 'Golden', body: '#ffcf33', wing: '#fff4c2', achievement: 'airhop_50' },
  { id: 'starry', name: 'Starry', body: '#2c3e8f', wing: '#9ee6ff', achievement: 'daily_5' },
];

export function skinById(id: string): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

export function canUnlockSkin(p: Profile, s: Skin): boolean {
  if (p.skins.includes(s.id)) return false;
  if (s.cost !== undefined) return p.sparks >= s.cost;
  return !!s.achievement && s.achievement in p.achievements;
}

export function unlockSkin(p: Profile, s: Skin): boolean {
  if (!canUnlockSkin(p, s)) return false;
  if (s.cost !== undefined) p.sparks -= s.cost;
  p.skins.push(s.id);
  return true;
}
