// VC-701: the API calls carry the build-time base path.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGame, getUpdate, submitMove, type ApiDeps } from '@/app/_client/api';

async function calledUrls(): Promise<string[]> {
  const urls: string[] = [];
  const deps: ApiDeps = {
    fetch: async (url) => {
      urls.push(url);
      return new Response('{}', { status: 500 });
    },
    setTimeout: () => 0,
    clearTimeout: () => {},
  };
  await createGame(deps, { humanName: 'Ana', aiCount: 1 });
  await getUpdate(deps, 'abc', 'token', 0);
  await submitMove(deps, 'abc', 'token', { version: 0, moveId: 'm', clientRequestId: 'r' });
  return urls;
}

describe('VC-701: base path', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('prefixes every call when set', async () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/four-banners');

    expect(await calledUrls()).toEqual([
      '/four-banners/api/games',
      '/four-banners/api/games/abc?since=0',
      '/four-banners/api/games/abc/moves',
    ]);
  });

  it('calls the root when unset', async () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '');

    expect(await calledUrls()).toEqual([
      '/api/games',
      '/api/games/abc?since=0',
      '/api/games/abc/moves',
    ]);
  });
});
