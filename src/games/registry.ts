import { airhopDef } from './airhop';
import { echoDef } from './echo';
import { keeperDef } from './keeper';
import { reflexDef } from './reflex';
import type { GameDef, GameId } from './types';

/** The launch library. Only complete, playable games are listed here;
 *  everything else lives in docs/08-roadmap.md, never as a dead card. */
export const GAMES: GameDef[] = [airhopDef, keeperDef, reflexDef, echoDef];

export function gameById(id: GameId): GameDef {
  return GAMES.find((g) => g.id === id)!;
}
