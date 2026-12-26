// The game page's reducer: VC-520, and the round points of VC-507 and FR-526.
import { describe, expect, it } from 'vitest';
import { gameReducer, initialGameState } from '@/app/_client/game-state';
import { getUpdate } from '@/app/_client/api';
import type { PlayerUpdate } from '@/src/domain/types';
import { makeUpdate, startGame } from './support/games';
import { inProcessApi } from './support/in-process-api';

const adopt = (update: PlayerUpdate, state = initialGameState) =>
  gameReducer(state, { type: 'adopt', update, source: 'load' });

const completed = (round: number, points: number[]) =>
  ({ type: 'round-completed', round, points, totals: points }) as const;

describe('VC-520: versions', () => {
  it('ignores an update older than the adopted one, its events included', () => {
    const newer = adopt(makeUpdate({ round: 3 }, 9));
    const stale = { ...makeUpdate({ round: 2 }, 8), events: [completed(1, [1, 2])] };

    const after = adopt(stale, newer);

    expect(after).toBe(newer);
    expect(after.table!.round).toBe(3);
  });

  it('adopts a newer one', () => {
    const state = adopt(makeUpdate({ round: 3 }, 9), adopt(makeUpdate({ round: 2 }, 8)));

    expect(state.table!.round).toBe(3);
    expect(state.update!.version).toBe(9);
  });
});

describe('VC-507: round points of a load', () => {
  it('records both finished rounds of the read events', async () => {
    const api = inProcessApi();
    const { gameId, seatToken } = await startGame(api, 2);
    const read = await getUpdate(
      { fetch: api.fetch, setTimeout, clearTimeout },
      gameId,
      seatToken,
      0,
    );
    if (read.kind !== 'ok') throw new Error(read.kind);

    const { roundPoints, update } = adopt(read.body);

    expect(Object.keys(roundPoints)).toEqual(['1', '2']);
    const totals = update!.view.scores.map(
      (_, seat) => roundPoints[1]![seat]! + roundPoints[2]![seat]!,
    );
    expect(totals).toEqual(update!.view.scores);
  });

  it('records a round once, however often it arrives', () => {
    const update = { ...makeUpdate(), events: [completed(1, [2, 1])] };

    const state = adopt(update, adopt(update));

    expect(state.roundPoints).toEqual({ 1: [2, 1] });
  });
});

describe('VC-518: the update of a 409', () => {
  it('records the round points of its events and sets the notice', () => {
    const update = { ...makeUpdate({ round: 2 }, 2), events: [completed(1, [2, 1])] };

    const state = gameReducer(adopt(makeUpdate()), {
      type: 'adopt',
      update,
      source: 'conflict',
    });

    expect(state.roundPoints).toEqual({ 1: [2, 1] });
    expect(state.notice).toEqual({ kind: 'advanced' });
  });
});
