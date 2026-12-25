import { describe, expect, it } from 'vitest';
import type { PlayerUpdate } from '@/src/domain/types';
import { harness, type LogEntry } from './fixtures';

function aiMoves(update: PlayerUpdate): number {
  return update.events.filter((event) => event.type === 'card-placed' && event.seat !== 0).length;
}

/** The only line logged since `from`. */
function lineSince(logs: LogEntry[], from: number): Record<string, unknown> {
  expect(logs.slice(from).map(({ level }) => level)).toEqual(['info']);
  return logs[from]!.line;
}

const broken = () => {
  throw new TypeError('x'.repeat(600));
};

describe('request log (VC-432)', () => {
  it('logs every field of a create, a GET, a move and a 409', async () => {
    const api = harness();
    const { gameId, token, update } = await api.create(5);
    expect(lineSince(api.logs, 0)).toEqual({
      route: 'POST /api/games',
      gameId,
      seat: 0,
      fromVersion: null,
      toVersion: 0,
      aiMoves: aiMoves(update),
      status: 201,
      durationMs: 5,
      errorCode: null,
    });

    let from = api.logs.length;
    const moved = await api.send('move', gameId, { token, body: api.moveBody(update) });
    expect(aiMoves(moved.body)).toBeGreaterThan(0);
    expect(lineSince(api.logs, from)).toEqual({
      route: 'POST /api/games/[id]/moves',
      gameId,
      seat: 0,
      fromVersion: 0,
      toVersion: 1,
      aiMoves: aiMoves(moved.body),
      status: 200,
      durationMs: 5,
      errorCode: null,
    });

    from = api.logs.length;
    const read = await api.send('get', gameId, { token }, '?since=0');
    expect(lineSince(api.logs, from)).toEqual({
      route: 'GET /api/games/[id]',
      gameId,
      seat: 0,
      fromVersion: 0,
      toVersion: 1,
      aiMoves: aiMoves(read.body),
      status: 200,
      durationMs: 5,
      errorCode: null,
    });

    from = api.logs.length;
    const stale = await api.send('move', gameId, {
      token,
      body: api.moveBody(update, { clientRequestId: 'other' }),
    });
    expect(lineSince(api.logs, from)).toEqual({
      route: 'POST /api/games/[id]/moves',
      gameId,
      seat: 0,
      fromVersion: 0,
      toVersion: 1,
      aiMoves: aiMoves(stale.body.update),
      status: 409,
      durationMs: 5,
      errorCode: 'version_conflict',
    });
    await api.expectNoSecretsLogged();
  });

  it('logs a failed request with null for what it does not know', async () => {
    const api = harness();
    await api.send('get', 'ABC', { token: 'abc' });
    expect(lineSince(api.logs, 0)).toEqual({
      route: 'GET /api/games/[id]',
      gameId: null,
      seat: null,
      fromVersion: null,
      toVersion: null,
      aiMoves: null,
      status: 404,
      durationMs: 5,
      errorCode: 'game_not_found',
    });
  });

  it('logs a sent version or since only when it is valid', async () => {
    const api = harness();
    const { gameId, token } = await api.create();
    const body = { version: 3, moveId: '', clientRequestId: 'r' };
    let from = api.logs.length;
    await api.send('move', gameId, { token, body });
    expect(lineSince(api.logs, from)).toMatchObject({ fromVersion: 3, status: 400 });

    from = api.logs.length;
    await api.send('move', gameId, { token, body: { ...body, version: -1 } });
    expect(lineSince(api.logs, from)).toMatchObject({ fromVersion: null, status: 400 });

    from = api.logs.length;
    await api.send('get', gameId, { token }, '?since=7');
    expect(lineSince(api.logs, from)).toMatchObject({ fromVersion: null, status: 400 });
  });

  it('logs a 500 with one request line and one error line', async () => {
    const api = harness({ deps: { getService: broken } });
    const id = 'a'.repeat(26);
    await api.send('get', id, { token: 'secret-token' });

    expect(api.logs.map(({ level }) => level)).toEqual(['info', 'error']);
    expect(api.logs[0]!.line).toEqual({
      route: 'GET /api/games/[id]',
      gameId: id,
      seat: null,
      fromVersion: null,
      toVersion: null,
      aiMoves: null,
      status: 500,
      durationMs: 5,
      errorCode: 'internal',
    });
    expect(api.logs[1]!.line).toEqual({
      route: 'GET /api/games/[id]',
      gameId: id,
      errorName: 'TypeError',
      errorMessage: 'x'.repeat(500),
      stack: expect.stringContaining('TypeError'),
    });
    expect(JSON.stringify(api.logs)).not.toContain('secret-token');
  });

  it.each(['warn', 'error'])('logs only the error line at LOG_LEVEL=%s', async (level) => {
    const api = harness({ env: { LOG_LEVEL: level } });
    await api.create();
    expect(api.logs).toEqual([]);

    const failing = harness({ env: { LOG_LEVEL: level }, deps: { getService: broken } });
    await failing.send('create', '', { body: { humanName: 'Ana', aiCount: 1 } });
    expect(failing.logs.map((entry) => entry.level)).toEqual(['error']);
  });

  it('logs requests at LOG_LEVEL=debug', async () => {
    const api = harness({ env: { LOG_LEVEL: 'debug' } });
    await api.create();
    expect(api.logs).toHaveLength(1);
  });
});
