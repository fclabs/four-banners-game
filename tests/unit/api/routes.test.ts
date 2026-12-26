// The route files with their real dependencies: environment, factory and console.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BASE } from './fixtures';

let lines: { out: string[]; error: string[] };
let directory: string;

beforeEach(async () => {
  vi.resetModules();
  directory = await mkdtemp(path.join(tmpdir(), 'api-routes-'));
  for (const name of ['STORAGE_DRIVER', 'LOG_LEVEL', 'RETENTION_DAYS']) vi.stubEnv(name, '');
  vi.stubEnv('FILE_STORE_DIR', directory);
  lines = { out: [], error: [] };
  vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.out.push(line));
  vi.spyOn(console, 'error').mockImplementation((line: string) => void lines.error.push(line));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(directory, { recursive: true });
});

function createRequest(): Request {
  return new Request(BASE, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ humanName: 'Ana', aiCount: 2 }),
  });
}

describe('routes', () => {
  it('create, read and play a game on the file store', async () => {
    const { POST: create } = await import('@/app/api/games/route');
    const { GET: read } = await import('@/app/api/games/[id]/route');
    const { POST: move } = await import('@/app/api/games/[id]/moves/route');

    const created = await create(createRequest());
    expect(created.status).toBe(201);
    const { gameId, seatToken, update } = await created.json();
    const context = { params: Promise.resolve({ id: gameId }) };
    const headers = { authorization: `Bearer ${seatToken}`, 'content-type': 'application/json' };

    const got = await read(new Request(`${BASE}/${gameId}`, { headers }), context);
    expect(got.status).toBe(200);
    expect(await got.json()).toEqual({ ...update, events: [] });

    const body = JSON.stringify({
      version: 0,
      moveId: update.legalMoves[0].id,
      clientRequestId: 'r',
    });
    const moved = await move(
      new Request(`${BASE}/${gameId}/moves`, { method: 'POST', headers, body }),
      context,
    );
    expect(moved.status).toBe(200);
    expect(lines.out).toHaveLength(3);
    expect(lines.out.join()).not.toContain(seatToken);
    expect(lines.error).toEqual([]);
  });

  it.each([
    ['RETENTION_DAYS', '0', 'must be a decimal integer (digits only) between 1 and 3650'],
    ['STORAGE_DRIVER', 'blob', 'must be one of memory, file'],
  ])('answers 500 and names %s without its value (VC-431)', async (name, value, problem) => {
    vi.stubEnv(name, value);
    const { POST: create } = await import('@/app/api/games/route');

    const response = await create(createRequest());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: { code: 'internal', message: 'Internal error' },
    });
    expect(lines.error).toHaveLength(1);
    const line = JSON.parse(lines.error[0]!);
    expect(line.errorName).toBe('ConfigError');
    // The whole message is fixed text, so the value is nowhere in it.
    expect(line.errorMessage).toBe(`Invalid configuration:\n  - ${name} ${problem}`);

    // A failed build of the service is not kept.
    vi.stubEnv(name, '');
    expect((await create(createRequest())).status).toBe(201);
  });
});
