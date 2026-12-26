// The test setup itself: the in-process API behind `api.ts`, and TSX in jsdom.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createGame, getUpdate, submitMove } from '@/app/_client/api';
import { inProcessApi } from './support/in-process-api';

describe('in-process API', () => {
  it('creates a game, reads it and plays a move through api.ts', async () => {
    const api = inProcessApi();
    const deps = { fetch: api.fetch, setTimeout, clearTimeout };

    const created = await createGame(deps, { humanName: 'Ana', aiCount: 2 });
    if (created.kind !== 'ok') throw new Error(created.kind);
    const { gameId, seatToken, update } = created.body;
    expect(update.view.seats[0]!.name).toBe('Ana');

    const read = await getUpdate(deps, gameId, seatToken, 0);
    expect(read).toMatchObject({ kind: 'ok', body: { version: update.version } });

    const move = { version: update.version, moveId: update.legalMoves[0]!.id };
    const moved = await submitMove(deps, gameId, seatToken, { ...move, clientRequestId: 'a' });
    expect(moved.kind).toBe('ok');

    // The same version with another request id is stale.
    const stale = await submitMove(deps, gameId, seatToken, { ...move, clientRequestId: 'b' });
    expect(stale.kind).toBe('conflict');

    expect(api.calls.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'POST /api/games',
      `GET /api/games/${gameId}?since=0`,
      `POST /api/games/${gameId}/moves`,
      `POST /api/games/${gameId}/moves`,
    ]);
  });
});

describe('jsdom project', () => {
  it('renders TSX and handles a user event', async () => {
    let presses = 0;
    render(<button onClick={() => presses++}>Jugar</button>);

    await userEvent.click(screen.getByRole('button', { name: 'Jugar' }));

    expect(presses).toBe(1);
  });
});
