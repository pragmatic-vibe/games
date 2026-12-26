import { caroEngine, caroMetadata } from '@/games/caro/engine';
import { chessEngine, chessMetadata } from '@/games/chess/engine';

import { GAME_IDS, isGameId, type GameEngine, type GameId, type GameMetadata } from './types';

/**
 * Single place where board games plug into the room layer.
 * Adding a new game = create `games/<id>/engine.ts` + `Board.tsx`, then add
 * one entry here (and one board case in RoomArena).
 */
export interface GamePlugin {
  metadata: GameMetadata;
  // Engines are typed per game; the registry erases the generic for the room layer.
  engine: GameEngine<any, any>;
}

export const gameRegistry: Record<GameId, GamePlugin> = {
  caro: { metadata: caroMetadata, engine: caroEngine },
  chess: { metadata: chessMetadata, engine: chessEngine },
};

export function getGamePlugin(gameId: GameId): GamePlugin {
  return gameRegistry[gameId] ?? gameRegistry.caro;
}

export function getGameMetadata(gameId: GameId): GameMetadata {
  return getGamePlugin(gameId).metadata;
}

export function getGameEngine(gameId: GameId): GameEngine<any, any> {
  return getGamePlugin(gameId).engine;
}

export function listGamePlugins(): GamePlugin[] {
  return GAME_IDS.map((id) => gameRegistry[id]);
}

export function resolveGameId(value: unknown): GameId {
  return isGameId(value) ? value : 'caro';
}
