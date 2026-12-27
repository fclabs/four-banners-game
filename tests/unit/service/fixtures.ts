import { ENGINE_VERSION } from '@/src/domain/rules';
// A service on a memory store, helpers to play and save games, and the BR-401 response check.
import { createHash } from 'node:crypto';
import { expect } from 'vitest';
import type { GameEvent, PlayerUpdate, SeatInfo } from '@/src/domain/types';
import { createGame } from '@/src/engine';
import { runAiLoop } from '@/src/service/ai-loop';
import { GameService, type GameServiceDeps } from '@/src/service/game-service';
import { GameStateManager } from '@/src/state/game-state-manager';
import type { Commit, GameMeta } from '@/src/state/schemas';
import { MemoryObjectStore } from '@/src/storage/memory-store';

export const TOKEN = 'saved-game-token';

export function setup(deps: Omit<GameServiceDeps, 'state'> = {}) {
  const store = new MemoryObjectStore();
  const state = new GameStateManager(store);
  return { store, state, service: new GameService({ state, ...deps }) };
}

export type Setup = ReturnType<typeof setup>;

export function seatsWith(strategy: string, players: number): SeatInfo[] {
  return Array.from({ length: players }, (_, seat): SeatInfo =>
    seat === 0
      ? { name: 'Ana', kind: 'human', strategy: null }
      : { name: `Bot ${seat}`, kind: 'ai', strategy },
  );
}

/** Saves a game directly, played forward to the human's turn unless `advance` is false. */
export async function saveGame(
  { state }: Setup,
  options: {
    gameId?: string;
    seats?: SeatInfo[];
    seed?: string;
    engineVersion?: number;
    advance?: boolean;
  } = {},
): Promise<string> {
  const {
    gameId = 'a'.repeat(26),
    seats = seatsWith('random-v1', 3),
    seed = 'saved-seed',
    engineVersion = ENGINE_VERSION,
    advance = true,
  } = options;
  const at = '2026-12-25T10:00:00.000Z';
  const meta: GameMeta = {
    schemaVersion: 1,
    gameId,
    engineVersion,
    createdAt: at,
    seats,
    seatTokenHashes: seats.map(({ kind }) =>
      kind === 'human' ? createHash('sha256').update(TOKEN).digest('hex') : null,
    ),
  };
  const start = { ...createGame({ gameId, seats, seed }), history: [], moves: [] };
  await state.create(meta, {
    version: 0,
    at,
    clientRequestId: null,
    ...(advance ? runAiLoop(start) : start),
  });
  return gameId;
}

/** Plays the first legal move until the game is over; returns every response, `first` included. */
export async function playOut(
  { service }: Setup,
  gameId: string,
  token: string,
  first: PlayerUpdate,
): Promise<PlayerUpdate[]> {
  const updates = [first];
  let update = first;
  while (update.view.phase !== 'game-over') {
    update = await service.submitMove(gameId, token, {
      version: update.version,
      moveId: update.legalMoves[0]!.id,
      clientRequestId: `move-${update.version}`,
    });
    updates.push(update);
  }
  return updates;
}

export async function commitsOf({ state }: Setup, gameId: string): Promise<Commit[]> {
  const latest = await state.loadLatest(gameId);
  return Promise.all(
    Array.from({ length: latest.version + 1 }, (_, version) => state.load(gameId, version)),
  );
}

export async function storedKeys({ store }: Setup): Promise<string[]> {
  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await store.list('', { cursor });
    keys.push(...page.keys);
    cursor = page.cursor;
  } while (cursor !== undefined);
  return keys;
}

const CARD = /(10|[3-9JQKA])[SHDC](?![A-Za-z])/;

/** Every key and string in `value`. */
function walk(value: unknown, keys: string[], strings: string[]): void {
  if (typeof value === 'string') strings.push(value);
  if (typeof value !== 'object' || value === null) return;
  for (const [key, child] of Object.entries(value)) {
    keys.push(key);
    walk(child, keys, strings);
  }
}

/**
 * Checks a response against the stored commit of its version: cards only in the own hand, own
 * piles, legal moves, or piles revealed in a completed round; nothing secret.
 */
export function expectNoLeak(update: PlayerUpdate, commit: Commit): void {
  const { state, history } = commit;
  expect(update.view.hand).toEqual(state.hands[0]);
  expect(update.view.piles).toEqual(state.piles.map((pile) => pile[0]));
  for (const move of update.legalMoves) expect(state.hands[0]).toContain(move.card);

  const completed = history.map(({ pile, cards }) => JSON.stringify([pile, cards]));
  const others: GameEvent[] = [];
  for (const event of update.events) {
    if (event.type !== 'pile-revealed') others.push(event);
    else expect(completed).toContain(JSON.stringify([event.pile, event.cards]));
  }
  const view: Record<string, unknown> = { ...update.view };
  delete view.hand;
  delete view.piles;
  delete view.gameId;
  const rest = others.map((event) => ({ ...event, gameId: undefined }));
  const keys: string[] = [];
  const strings: string[] = [];
  walk({ view, events: rest }, keys, strings);
  expect(strings.filter((text) => CARD.test(text))).toEqual([]);

  const allKeys: string[] = [];
  walk(update, allKeys, []);
  for (const key of ['seed', 'seatTokenHashes', 'moves', 'history']) {
    expect(allKeys).not.toContain(key);
  }
  expect(JSON.stringify(update)).not.toContain(state.seed);
}
