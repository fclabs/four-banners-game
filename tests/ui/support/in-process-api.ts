// A `fetch` for UI tests that serves the three routes from the real handlers, with a real
// `GameService` on a memory store. Every call is recorded, and failures can be injected.
import {
  createGameHandler,
  getGameHandler,
  type HandlerDeps,
  submitMoveHandler,
} from '@/app/api/_lib/handlers';
import { loadConfig } from '@/src/config';
import { GameService } from '@/src/service/game-service';
import { GameStateManager } from '@/src/state/game-state-manager';
import { MemoryObjectStore } from '@/src/storage/memory-store';

const ORIGIN = 'http://localhost';

export interface RecordedCall {
  method: string;
  /** Path and query, e.g. `/api/games/<id>?since=0`. */
  path: string;
  /** Names in lower case. */
  headers: Record<string, string>;
  /** The request body, parsed. */
  body: unknown;
  init: RequestInit;
}

/**
 * - `'reject-before'`: the call fails as a network error and no handler runs.
 * - `'reject-after'`: the handler runs, so the game moves on, and then the call fails.
 * - `'hang'`: no answer until the call's signal aborts it.
 * - `{ status, body }`: that answer; no handler runs.
 */
export type Failure =
  'reject-before' | 'reject-after' | 'hang' | { status: number; body?: unknown };

export interface InProcessApi {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  service: GameService;
  calls: RecordedCall[];
  /** Queues one failure for each of the next calls, in order. */
  failNext: (...failures: Failure[]) => void;
}

function hang(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise((_, reject) => {
    signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), {
      once: true,
    });
  });
}

export function inProcessApi(): InProcessApi {
  const service = new GameService({ state: new GameStateManager(new MemoryObjectStore()) });
  const deps: HandlerDeps = {
    getService: () => service,
    getConfig: () => loadConfig({ LOG_LEVEL: 'error' }),
    now: () => 0,
    log: (level, line) => {
      if (level === 'error') console.error(line);
    },
  };
  const calls: RecordedCall[] = [];
  const failures: Failure[] = [];

  function route(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (request.method === 'POST' && pathname === '/api/games') {
      return createGameHandler(request, deps);
    }
    const match = /^\/api\/games\/([^/]+)(\/moves)?$/.exec(pathname);
    if (match !== null) {
      const context = { params: Promise.resolve({ id: decodeURIComponent(match[1]!) }) };
      const isMove = match[2] !== undefined;
      if (isMove && request.method === 'POST') return submitMoveHandler(request, context, deps);
      if (!isMove && request.method === 'GET') return getGameHandler(request, context, deps);
    }
    throw new Error(`No route for ${request.method} ${pathname}`);
  }

  return {
    service,
    calls,
    failNext: (...next) => void failures.push(...next),
    fetch: async (url, init = {}) => {
      const { pathname, search } = new URL(url, ORIGIN);
      const method = init.method ?? 'GET';
      const headers = new Headers(init.headers);
      const body = typeof init.body === 'string' ? init.body : undefined;
      calls.push({
        method,
        path: pathname + search,
        headers: Object.fromEntries(headers),
        body: body === undefined ? undefined : (JSON.parse(body) as unknown),
        init,
      });

      const failure = failures.shift();
      if (failure === 'reject-before') throw new TypeError('Failed to fetch');
      if (failure === 'hang') return hang(init.signal);
      if (typeof failure === 'object') {
        return new Response(JSON.stringify(failure.body ?? {}), { status: failure.status });
      }
      // The signal is not passed on: jsdom's `AbortSignal` is not the one Node's `Request` takes.
      const response = await route(
        new Request(new URL(url, ORIGIN), { method, headers, body: body ?? null }),
      );
      if (failure === 'reject-after') throw new TypeError('Failed to fetch');
      return response;
    },
  };
}
