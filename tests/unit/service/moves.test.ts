import { describe, expect, it, vi } from 'vitest';
import type { PlayerUpdate, RevealedPile } from '@/src/domain/types';
import {
  applyMove,
  createGame,
  currentActor,
  deriveRng,
  legalMoves,
  resolveBattle,
  tableViewFor,
} from '@/src/engine';
import { extendHistory, getStrategy } from '@/src/players';
import { IllegalMove, NotYourTurn, VersionConflict } from '@/src/service/errors';
import type { Commit } from '@/src/state/schemas';
import {
  commitsOf,
  expectNoLeak,
  playOut,
  saveGame,
  seatsWith,
  setup,
  TOKEN,
  type Setup,
} from './fixtures';

/** The 64 KiB bound of NFR-402. */
const MAX_COMMIT_BYTES = 64 * 1024;

async function newGame(aiCount = 2) {
  const game = setup();
  const created = await game.service.createGame({ humanName: 'Ana', aiCount });
  return { game, ...created };
}

function move(update: PlayerUpdate, clientRequestId = 'request') {
  return { version: update.version, moveId: update.legalMoves[0]!.id, clientRequestId };
}

async function conflictOf(promise: Promise<unknown>): Promise<PlayerUpdate> {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(VersionConflict);
  return (error as VersionConflict).update;
}

/**
 * Replays every stored AI move from the previous state: it must be what `strategy` chooses from
 * the seat's view, legal moves, the history of earlier rounds, the battle rules and its stream.
 */
function expectAiChoices(commits: Commit[], strategy: string, fromStart: boolean): number {
  let history: RevealedPile[] = [];
  let decisions = 0;
  for (const [version, commit] of commits.entries()) {
    if (version > 0) {
      let state = commits[version - 1]!.state;
      for (const [index, { seat, moveId }] of commit.moves.entries()) {
        expect(seat).toBe(currentActor(state));
        if (index === 0) {
          expect(seat).toBe(0);
        } else {
          const choice = getStrategy(strategy).choose(
            tableViewFor(state, seat),
            legalMoves(state, seat),
            deriveRng(state.seed, 'ai', seat, state.round, state.placements.length),
            { history, resolveBattle },
          );
          expect(moveId).toBe(choice.id);
          decisions++;
        }
        const transition = applyMove(state, seat, moveId);
        state = transition.state;
        history = extendHistory(history, transition.events);
      }
      expect(state).toEqual(commit.state);
    } else if (!fromStart) {
      history = commit.history;
    } else {
      history = extendHistory([], commit.events);
    }
    expect(commit.history).toEqual(history);
  }
  return decisions;
}

describe('submitMove', () => {
  it.each([1, 2, 3, 4, 5])(
    'plays a whole game against %i AIs, one commit per move (VC-408, VC-433, VC-439)',
    async (aiCount) => {
      const { game, gameId, seatToken, update } = await newGame(aiCount);
      const updates = await playOut(game, gameId, seatToken, update);
      const commits = await commitsOf(game, gameId);

      expect(commits).toHaveLength(updates.length);
      for (const [version, response] of updates.entries()) {
        const commit = commits[version]!;
        expect(response.version).toBe(version);
        expect(response.events).toEqual(commit.events);
        expect([0, null]).toContain(response.view.toAct);
        expect(response.view.toAct === null).toBe(response.view.phase === 'game-over');
        expectNoLeak(response, commit);
        expect(Buffer.byteLength(JSON.stringify(commit))).toBeLessThanOrEqual(MAX_COMMIT_BYTES);
      }
      expect(updates.at(-1)!.view.phase).toBe('game-over');
    },
  );

  it('plays on through the battle and the next deal (VC-409, VC-410)', async () => {
    const { game, gameId, seatToken, update } = await newGame(3);
    let current = update;
    while (current.view.round === 1) {
      current = await game.service.submitMove(
        gameId,
        seatToken,
        move(current, `${current.version}`),
      );
    }
    const types = current.events.map((event) => event.type);
    const completed = types.indexOf('round-completed');

    expect(types.filter((type) => type === 'pile-revealed')).toHaveLength(2);
    expect(types.lastIndexOf('pile-revealed')).toBeLessThan(completed);
    expect(types.indexOf('round-started')).toBeGreaterThan(completed);
    const commit = await game.state.load(gameId, current.version);
    expect(commit.moves.length).toBe(types.filter((type) => type === 'card-placed').length);
  });

  it('answers a stale version with the latest update and the missed events (VC-410)', async () => {
    const { game, gameId, seatToken, update } = await newGame();
    const first = await game.service.submitMove(gameId, seatToken, move(update, 'one'));
    const second = await game.service.submitMove(gameId, seatToken, move(first, 'two'));

    const stale = await conflictOf(
      game.service.submitMove(gameId, seatToken, move(update, 'other')),
    );
    expect(stale).toEqual({ ...second, events: [...first.events, ...second.events] });

    const ahead = await conflictOf(
      game.service.submitMove(gameId, seatToken, { ...move(second, 'two'), version: 3 }),
    );
    expect(ahead).toEqual({ ...second, events: [] });
    expect(await commitsOf(game, gameId)).toHaveLength(3);
  });

  it('returns the original response to a repeated request (VC-411)', async () => {
    const { game, gameId, seatToken, update } = await newGame();
    const request = move(update, 'one');
    const original = await game.service.submitMove(gameId, seatToken, request);

    const again = await game.service.submitMove(gameId, seatToken, request);
    expect(JSON.stringify(again)).toBe(JSON.stringify(original));
    await playOut(game, gameId, seatToken, original);
    const later = await game.service.submitMove(gameId, seatToken, request);
    expect(JSON.stringify(later)).toBe(JSON.stringify(original));
    const commits = await commitsOf(game, gameId);
    expect(commits.filter((commit) => commit.clientRequestId === 'one')).toHaveLength(1);
  });

  it('lets one of 10 concurrent requests win (VC-412)', async () => {
    const { game, gameId, seatToken, update } = await newGame();
    const commit = vi.spyOn(game.state, 'commit');
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) =>
        game.service.submitMove(gameId, seatToken, move(update, `request-${i}`)),
      ),
    );

    expect(commit).toHaveBeenCalledTimes(10);
    const won = results.filter((result) => result.status === 'fulfilled');
    const lost = results.filter((result) => result.status === 'rejected');
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(9);
    for (const { reason } of lost) {
      expect(reason).toBeInstanceOf(VersionConflict);
      expect((reason as VersionConflict).update).toEqual(won[0]!.value);
    }
    expect(await commitsOf(game, gameId)).toHaveLength(2);
  });

  it('gives 10 concurrent copies of a request one result (VC-412)', async () => {
    const { game, gameId, seatToken, update } = await newGame();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => game.service.submitMove(gameId, seatToken, move(update))),
    );

    for (const result of results) expect(result).toEqual(results[0]);
    expect(await commitsOf(game, gameId)).toHaveLength(2);
  });

  it('refuses an unknown move and a move to a full pile (VC-413)', async () => {
    const { game, gameId, seatToken, update } = await newGame();
    let current = update;
    const fullPile = () =>
      current.view.piles.findIndex((pile) => pile.length === current.view.pileCount) + 1;
    const attempt = (moveId: string) =>
      game.service.submitMove(gameId, seatToken, {
        version: current.version,
        moveId,
        clientRequestId: 'bad',
      });

    await expect(attempt('place:ZZ:1')).rejects.toBeInstanceOf(IllegalMove);
    while (fullPile() === 0) {
      current = await game.service.submitMove(
        gameId,
        seatToken,
        move(current, `${current.version}`),
      );
    }
    await expect(attempt(`place:${current.view.hand[0]}:${fullPile()}`)).rejects.toBeInstanceOf(
      IllegalMove,
    );
    expect(await commitsOf(game, gameId)).toHaveLength(current.version + 1);
  });

  it('refuses any move once the game is over (VC-413)', async () => {
    const { game, gameId, seatToken, update } = await newGame(1);
    const last = (await playOut(game, gameId, seatToken, update)).at(-1)!;

    await expect(
      game.service.submitMove(gameId, seatToken, {
        version: last.version,
        moveId: 'place:AS:1',
        clientRequestId: 'late',
      }),
    ).rejects.toBeInstanceOf(IllegalMove);
    expect(await commitsOf(game, gameId)).toHaveLength(last.version + 1);
  });

  it('refuses a move when an AI is to act (VC-414)', async () => {
    const game: Setup = setup();
    let gameId = '';
    // The first seed whose dealer makes a seat other than the human lead.
    for (const [i, letter] of [...'abcdefgh'].entries()) {
      gameId = await saveGame(game, {
        gameId: letter.repeat(26),
        seed: `seed-${i}`,
        advance: false,
      });
      if (currentActor((await game.state.load(gameId, 0)).state) !== 0) break;
    }
    expect(currentActor((await game.state.load(gameId, 0)).state)).not.toBe(0);

    await expect(
      game.service.submitMove(gameId, TOKEN, {
        version: 0,
        moveId: 'place:AS:1',
        clientRequestId: 'early',
      }),
    ).rejects.toBeInstanceOf(NotYourTurn);
    expect(await commitsOf(game, gameId)).toHaveLength(1);
  });

  it('plays a saved random-v1 game with random-v1 (VC-402)', async () => {
    const game = setup();
    const gameId = await saveGame(game, { seats: seatsWith('random-v1', 4) });
    const heuristic = vi.spyOn(getStrategy('heuristic-v1'), 'choose');
    await playOut(game, gameId, TOKEN, await game.service.getUpdate(gameId, TOKEN));

    expect(heuristic).not.toHaveBeenCalled();
    heuristic.mockRestore();
    const commits = await commitsOf(game, gameId);
    expect(commits.at(-1)!.state.phase).toBe('game-over');
    expect(expectAiChoices(commits, 'random-v1', false)).toBeGreaterThan(0);
  });

  it('hands each AI exactly what a player in its seat knows (VC-436)', async () => {
    const game = setup();
    const strategy = getStrategy('montecarlo-v1');
    const original = strategy.choose;
    const calls: unknown[] = [];
    const spy = vi.spyOn(strategy, 'choose').mockImplementation((view, moves, rng, knowledge) => {
      calls.push(structuredClone({ view, moves, history: knowledge.history }));
      expect(Object.keys(knowledge).sort()).toEqual(['history', 'resolveBattle']);
      expect(knowledge.resolveBattle).toBe(resolveBattle);
      return original(view, moves, rng, knowledge);
    });
    const { gameId, seatToken, update } = await game.service.createGame({
      humanName: 'Ana',
      aiCount: 3,
    });
    await playOut(game, gameId, seatToken, update);
    spy.mockRestore();
    const commits = await commitsOf(game, gameId);

    // Rebuild every decision's inputs from the stored moves alone.
    const expected: unknown[] = [];
    // Version 0's AI moves start from a fresh deal.
    const { seats, seed } = commits[0]!.state;
    let { state } = createGame({ gameId, seats, seed });
    let history: RevealedPile[] = [];
    for (const commit of commits) {
      for (const { seat, moveId } of commit.moves) {
        if (seat !== 0) {
          expected.push({
            view: tableViewFor(state, seat),
            moves: legalMoves(state, seat),
            history,
          });
        }
        const transition = applyMove(state, seat, moveId);
        state = transition.state;
        history = extendHistory(history, transition.events);
      }
      expect(commit.history).toEqual(history);
    }
    expect(calls).toEqual(expected);
    expect(history.length).toBeGreaterThan(2);
    expect(expectAiChoices(commits, 'montecarlo-v1', true)).toBeGreaterThan(0);
  });

  it('keeps playing a stored game with the strategy it names (VC-806)', async () => {
    const game = setup();
    const gameId = await saveGame(game, { seats: seatsWith('heuristic-v1', 3) });
    const montecarlo = vi.spyOn(getStrategy('montecarlo-v1'), 'choose');

    await playOut(game, gameId, TOKEN, await game.service.getUpdate(gameId, TOKEN));

    expect(montecarlo).not.toHaveBeenCalled();
    montecarlo.mockRestore();
    const commits = await commitsOf(game, gameId);
    expect(expectAiChoices(commits, 'heuristic-v1', true)).toBeGreaterThan(0);
  });
});
