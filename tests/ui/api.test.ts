// VC-503 (classification of a create), VC-516 (20 s abort) and the FR-520 transport rule.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_TIMEOUT_MS, type ApiDeps, createGame, getUpdate, submitMove } from '@/app/_client/api';
import { type Failure, type InProcessApi, inProcessApi } from './support/in-process-api';

const NEW_GAME = { humanName: 'Ana', aiCount: 2 };
const MOVE = { version: 1, moveId: 'place:AS:1', clientRequestId: 'request-1' };
const TRANSPORT = { kind: 'transport' };

let api: InProcessApi;
let deps: ApiDeps;

beforeEach(() => {
  api = inProcessApi();
  deps = { fetch: api.fetch, setTimeout, clearTimeout };
});

const CALLS = {
  create: () => createGame(deps, NEW_GAME),
  read: () => getUpdate(deps, 'game', 'token', 0),
  move: () => submitMove(deps, 'game', 'token', MOVE),
};

describe('VC-503: a failed create', () => {
  it.each<[string, Failure, unknown]>([
    ['400', { status: 400 }, { kind: 'error', status: 400 }],
    ['500', { status: 500 }, TRANSPORT],
    ['a network error', 'reject-before', TRANSPORT],
    ['201 of the wrong shape', { status: 201, body: { gameId: 'g' } }, TRANSPORT],
    ['200', { status: 200, body: {} }, TRANSPORT],
  ])('classifies %s', async (_, failure, expected) => {
    api.failNext(failure);

    expect(await CALLS.create()).toEqual(expected);
  });

  it('classifies the real 400 of the server', async () => {
    const result = await createGame(deps, { humanName: ' ', aiCount: 2 });

    expect(result).toEqual({ kind: 'error', status: 400 });
  });
});

describe('FR-520: statuses and bodies', () => {
  it.each([401, 404, 410])('names %i for a read and a move', async (status) => {
    api.failNext({ status }, { status });

    expect(await CALLS.read()).toEqual({ kind: 'error', status });
    expect(await CALLS.move()).toEqual({ kind: 'error', status });
  });

  it.each([400, 403, 413, 422])('names %i for a move only', async (status) => {
    api.failNext({ status }, { status });

    expect(await CALLS.move()).toEqual({ kind: 'error', status });
    expect(await CALLS.read()).toEqual(TRANSPORT);
  });

  it.each([429, 500, 503])('treats %i as a transport failure', async (status) => {
    api.failNext({ status }, { status }, { status });

    for (const call of Object.values(CALLS)) expect(await call()).toEqual(TRANSPORT);
  });

  it('treats a body of the wrong shape as a transport failure', async () => {
    const wrong = { version: 1, events: [], view: {}, legalMoves: [] };
    api.failNext(
      { status: 200, body: wrong },
      { status: 200, body: null },
      { status: 409, body: { error: { code: 'version_conflict', message: 'x' } } },
    );

    expect(await CALLS.read()).toEqual(TRANSPORT);
    expect(await CALLS.move()).toEqual(TRANSPORT);
    expect(await CALLS.move()).toEqual(TRANSPORT);
  });

  it('treats a body that is not JSON as a transport failure', async () => {
    deps.fetch = () => Promise.resolve(new Response('<html>', { status: 200 }));

    expect(await CALLS.read()).toEqual(TRANSPORT);
  });

  it('never throws, also when fetch throws at once', async () => {
    deps.fetch = () => {
      throw new TypeError('Illegal invocation');
    };

    expect(await CALLS.read()).toEqual(TRANSPORT);
  });

  it('calls the injected functions unbound, as the browser requires', async () => {
    const bound: unknown[] = [];
    deps.fetch = function (this: unknown) {
      bound.push(this);
      return Promise.reject(new TypeError('Failed to fetch'));
    };

    await CALLS.read();

    expect(bound).toEqual([undefined]);
  });
});

describe('the request', () => {
  it('is never cached and carries the token only in Authorization', async () => {
    api.failNext('reject-before', 'reject-before', 'reject-before');

    for (const call of Object.values(CALLS)) await call();

    expect(api.calls.map((call) => call.init.cache)).toEqual(['no-store', 'no-store', 'no-store']);
    expect(api.calls.map((call) => call.headers.authorization)).toEqual([
      undefined,
      'Bearer token',
      'Bearer token',
    ]);
    expect(api.calls.map((call) => call.path)).toEqual([
      '/api/games',
      '/api/games/game?since=0',
      '/api/games/game/moves',
    ]);
    expect(api.calls[2]!.body).toEqual(MOVE);
  });
});

describe('VC-516: a request with no answer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    deps = { fetch: api.fetch, setTimeout, clearTimeout };
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(Object.entries(CALLS))('aborts a %s at 20 s', async (_, call) => {
    api.failNext('hang');
    let result: unknown;
    void call().then((value) => (result = value));

    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS - 1);
    expect(result).toBeUndefined();
    expect(api.calls[0]!.init.signal!.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(API_TIMEOUT_MS).toBe(20_000);
    expect(result).toEqual(TRANSPORT);
    expect(api.calls[0]!.init.signal!.aborted).toBe(true);
  });

  it('ends at 20 s when the body never arrives', async () => {
    deps.fetch = () =>
      Promise.resolve({ status: 200, json: () => new Promise(() => {}) } as Response);
    let result: unknown;
    void CALLS.read().then((value) => (result = value));

    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS);

    expect(result).toEqual(TRANSPORT);
  });

  it('leaves no timer behind after an answer', async () => {
    api.failNext({ status: 500 });

    await CALLS.read();

    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('FR-520: the shape check against the real server', () => {
  it('accepts every update of a whole game, the finished one included', async () => {
    const created = await createGame(deps, { humanName: 'Ana', aiCount: 1 });
    if (created.kind !== 'ok') throw new Error(created.kind);
    const { gameId, seatToken } = created.body;
    let { update } = created.body;

    while (update.view.phase !== 'game-over') {
      const moved = await submitMove(deps, gameId, seatToken, {
        version: update.version,
        moveId: update.legalMoves[0]!.id,
        clientRequestId: `request-${update.version}`,
      });
      if (moved.kind !== 'ok') throw new Error(moved.kind);
      update = moved.body;
    }

    expect(update.view.finalRanking).toHaveLength(2);

    // A finished game without its ranking is a wrong shape.
    const { finalRanking, ...view } = update.view;
    api.failNext({ status: 200, body: { ...update, view } });
    expect(finalRanking).toBeDefined();
    expect(await getUpdate(deps, gameId, seatToken, 0)).toEqual(TRANSPORT);
  });
});
