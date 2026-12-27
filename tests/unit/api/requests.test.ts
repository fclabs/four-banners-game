import { ENGINE_VERSION } from '@/src/domain/rules';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { commitKey } from '@/src/state/keys';
import { FileObjectStore } from '@/src/storage/file-store';
import { saveGame, TOKEN } from '../service/fixtures';
import { harness } from './fixtures';

const UNUSED_ID = 'z'.repeat(26);
const directories: string[] = [];

async function directory(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'api-test-'));
  directories.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((dir) => rm(dir, { recursive: true })));
});

function invalid(field: string) {
  return {
    status: 400,
    body: { error: { code: 'invalid_request', message: `Invalid request: ${field}` } },
  };
}

/** A valid create body padded with whitespace to `size` bytes. */
function padded(size: number): string {
  const json = '{"humanName":"Ana","aiCount":1}';
  return json + ' '.repeat(size - json.length);
}

describe('body checks (VC-415)', () => {
  it('rejects another media type on both POST routes', async () => {
    const api = harness();
    const { gameId, token } = await api.create();
    const sent = { contentType: 'text/plain', body: '{}' };
    expect(await api.send('create', '', sent)).toEqual(invalid('body'));
    expect(await api.send('move', gameId, { ...sent, token })).toEqual(invalid('body'));
  });

  it('accepts parameters and any case in the media type', async () => {
    const api = harness();
    const answer = await api.send('create', '', {
      contentType: 'Application/JSON; charset=utf-8',
      body: { humanName: 'Ana', aiCount: 1 },
    });
    expect(answer.status).toBe(201);
  });

  it('limits the raw size, whatever Content-Length says', async () => {
    const api = harness();
    const tooLarge = await api.send('create', '', {
      body: padded(16_385),
      headers: { 'content-length': '10' },
    });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('payload_too_large');
    expect((await api.send('create', '', { body: padded(16_384) })).status).toBe(201);
  });

  it('checks the media type before the size', async () => {
    const api = harness();
    const answer = await api.send('create', '', {
      contentType: 'text/plain',
      body: padded(20_000),
    });
    expect(answer).toEqual(invalid('body'));
  });

  it.each([
    ['invalid UTF-8', new Uint8Array([0x7b, 0x22, 0xff, 0x22, 0x3a, 0x31, 0x7d])],
    ['an array', '[]'],
    ['a string', '"x"'],
    ['null', 'null'],
    ['broken JSON', '{'],
    ['nothing', ''],
  ])('rejects %s', async (_, body) => {
    expect(await harness().send('create', '', { body })).toEqual(invalid('body'));
  });
});

describe('field validation (VC-416)', () => {
  const valid = { humanName: 'Ana', aiCount: 2 };

  it.each([
    ['humanName', 'a'],
    ['humanName', 'a'.repeat(40)],
    ['humanName', `  ${'a'.repeat(40)}  `],
    ['aiCount', 1],
    ['aiCount', 5],
  ])('create accepts %s = %j', async (field, value) => {
    const answer = await harness().send('create', '', { body: { ...valid, [field]: value } });
    expect(answer.status).toBe(201);
  });

  it.each([
    ['humanName', ''],
    ['humanName', '   '],
    ['humanName', 'a'.repeat(41)],
    ['humanName', 7],
    ['humanName', undefined],
    ['aiCount', 0],
    ['aiCount', 6],
    ['aiCount', 1.5],
    ['aiCount', '2'],
    ['aiCount', undefined],
    ['seed', 'x'],
    ['__proto__', 'x'],
  ])('create rejects %s = %j', async (field, value) => {
    // A computed key makes `__proto__` an own property, as `JSON.parse` does.
    const body = { ...valid, [field]: value };
    expect(await harness().send('create', '', { body })).toEqual(invalid(field));
  });

  it('names the first fault of several', async () => {
    const body = { humanName: '', aiCount: 0, seed: 'x' };
    expect(await harness().send('create', '', { body })).toEqual(invalid('humanName'));
  });

  const move = { version: 0, moveId: 'x', clientRequestId: 'r' };

  it.each([
    ['version', 0],
    ['version', 99_999_998],
    ['moveId', 'x'],
    ['moveId', 'x'.repeat(32)],
    ['clientRequestId', 'r'],
    ['clientRequestId', 'r'.repeat(128)],
  ])('move accepts %s = %j', async (field, value) => {
    const api = harness();
    const { gameId, token } = await api.create();
    const answer = await api.send('move', gameId, { token, body: { ...move, [field]: value } });
    // Accepted by validation: the request reaches the version or the move check.
    expect([409, 422]).toContain(answer.status);
  });

  it.each([
    ['version', -1],
    ['version', 99_999_999],
    ['version', 0.5],
    ['version', '0'],
    ['moveId', ''],
    ['moveId', 'x'.repeat(33)],
    ['clientRequestId', ''],
    ['clientRequestId', 'r'.repeat(129)],
    ['seed', 'x'],
  ])('move rejects %s = %j', async (field, value) => {
    const api = harness();
    const { gameId, token } = await api.create();
    const answer = await api.send('move', gameId, { token, body: { ...move, [field]: value } });
    expect(answer).toEqual(invalid(field));
  });
});

describe('since (VC-417)', () => {
  it.each(['-1', '01', 'a', '', '1.0', '100000000', '0&since=0', 'latest+1'])(
    'rejects since=%s',
    async (since) => {
      const api = harness();
      const { gameId, token, update } = await api.create();
      const value = since === 'latest+1' ? String(update.version + 1) : since;
      expect(await api.send('get', gameId, { token }, `?since=${value}`)).toEqual(invalid('since'));
    },
  );

  it('accepts the latest version and ignores other parameters', async () => {
    const api = harness();
    const { gameId, token } = await api.create();
    const answer = await api.send('get', gameId, { token }, '?since=0&x=1');
    expect(answer.status).toBe(200);
    expect(answer.body.events).toEqual([]);
  });
});

describe('seat auth (VC-418)', () => {
  it.each([
    ['no header', null],
    ['Basic', 'Basic abc'],
    ['a 257-character token', `Bearer ${'a'.repeat(257)}`],
    ['a 256-character wrong token', `Bearer ${'a'.repeat(256)}`],
    ['two spaces', 'Bearer  abc'],
    ['another character', 'Bearer a+b'],
  ])('answers 401 to %s', async (_, authorization) => {
    const api = harness();
    const { gameId, update } = await api.create();
    for (const answer of [
      await api.send('get', gameId, { authorization }),
      await api.send('move', gameId, { authorization, body: api.moveBody(update) }),
    ]) {
      expect(answer.status).toBe(401);
      expect(answer.body.error.code).toBe('unauthorized');
    }
  });

  it('answers 401 to the token of another game', async () => {
    const api = harness();
    const first = await api.create();
    const second = await api.create();
    expect((await api.send('get', first.gameId, { token: second.token })).status).toBe(401);
  });
});

describe('unknown game (VC-419)', () => {
  it.each(['ABC', UNUSED_ID])('answers 404 to %s', async (id) => {
    const api = harness();
    const get = await api.send('get', id, { token: 'abc' });
    const move = await api.send('move', id, {
      token: 'abc',
      body: { version: 0, moveId: 'x', clientRequestId: 'r' },
    });
    for (const answer of [get, move]) {
      expect(answer.status).toBe(404);
      expect(answer.body.error.code).toBe('game_not_found');
    }
  });
});

describe('unsupported game (VC-420)', () => {
  it.each([
    ['another engine version', { engineVersion: 1 }],
    ['an unregistered strategy', { seats: undefined, strategy: 'gone-v1' }],
  ])('answers 410 to %s and saves nothing', async (_, options) => {
    const api = harness();
    const setup = { ...api, store: api.store as never };
    const gameId = await saveGame(setup, {
      engineVersion: 'engineVersion' in options ? options.engineVersion : ENGINE_VERSION,
      advance: false,
      ...('strategy' in options
        ? {
            seats: [
              { name: 'Ana', kind: 'human' as const, strategy: null },
              { name: 'Bot', kind: 'ai' as const, strategy: options.strategy },
            ],
          }
        : {}),
    });
    const answers = [
      await api.send('get', gameId, { token: TOKEN }),
      await api.send('move', gameId, {
        token: TOKEN,
        body: { version: 0, moveId: 'x', clientRequestId: 'r' },
      }),
    ];
    for (const answer of answers) {
      expect(answer.status).toBe(410);
      expect(answer.body.error.code).toBe('game_unsupported');
    }
    expect((await api.state.loadLatest(gameId)).version).toBe(0);
  });
});

describe('check order (VC-421)', () => {
  const badBody = { contentType: 'text/plain', body: 'x' };

  it('reports a bad id before a missing header', async () => {
    expect((await harness().send('move', 'ABC', badBody)).status).toBe(404);
  });

  it('reports a missing header before a bad body or since', async () => {
    const api = harness();
    expect((await api.send('move', UNUSED_ID, badBody)).status).toBe(401);
    expect((await api.send('get', UNUSED_ID, {}, '?since=a')).status).toBe(401);
  });

  it('reports a bad body or since before an unknown game', async () => {
    const api = harness();
    expect((await api.send('move', UNUSED_ID, { ...badBody, token: 'abc' })).status).toBe(400);
    expect((await api.send('get', UNUSED_ID, { token: 'abc' }, '?since=a')).status).toBe(400);
  });

  it('reports a bad body before a wrong token', async () => {
    const api = harness();
    const { gameId } = await api.create();
    expect((await api.send('move', gameId, { ...badBody, token: 'abc' })).status).toBe(400);
  });

  it('reports a wrong token before a since above the latest version', async () => {
    const api = harness();
    const { gameId } = await api.create();
    expect((await api.send('get', gameId, { token: 'abc' }, '?since=9')).status).toBe(401);
  });

  it('reports a stale version before an illegal move', async () => {
    const api = harness();
    const { gameId, token } = await api.create();
    const answer = await api.send('move', gameId, {
      token,
      body: { version: 5, moveId: 'nope', clientRequestId: 'r' },
    });
    expect(answer.status).toBe(409);
    expect(answer.body.update.version).toBe(0);
  });
});

describe('internal errors (VC-422)', () => {
  const internal = { error: { code: 'internal', message: 'Internal error' } };

  it('answers 500 with nothing from a corrupted commit file', async () => {
    const dir = await directory();
    const api = harness({ store: new FileObjectStore(dir) });
    const { gameId, token } = await api.create();
    await writeFile(path.join(dir, commitKey(gameId, 0)), '{"seed":"leak-me');

    const answer = await api.send('get', gameId, { token });
    expect(answer).toEqual({ status: 500, body: internal });
    expect(JSON.stringify(api.logs)).not.toContain('leak-me');
  });

  it('answers 500 when the store cannot be written', async () => {
    const dir = await directory();
    const file = path.join(dir, 'not-a-directory');
    await writeFile(file, '');
    const api = harness({ store: new FileObjectStore(file) });

    const answer = await api.send('create', '', { body: { humanName: 'Ana', aiCount: 1 } });
    expect(answer).toEqual({ status: 500, body: internal });
    expect(await readdir(dir)).toEqual(['not-a-directory']);
  });
});
