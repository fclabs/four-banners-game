// The three calls of the HTTP API. None of them throws: every outcome is an `ApiResult`.
import type { PlayerUpdate } from '@/src/domain/types';
import type { CreateGameBody, CreateGameRequest, MoveRequest } from './api-types';
import { isCreateBody, isPlayerUpdate } from './shape';

export type ApiResult<T> =
  | { kind: 'ok'; body: T }
  /** 409 on a move: the game's latest update. */
  | { kind: 'conflict'; update: PlayerUpdate }
  /** A status the spec names for this call. */
  | { kind: 'error'; status: number }
  /** A transport failure as defined by FR-520: everything else. */
  | { kind: 'transport' };

export interface ApiDeps {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  setTimeout: (handler: () => void, ms: number) => unknown;
  clearTimeout: (id: never) => void;
}

export const API_TIMEOUT_MS = 20_000;

interface CallSpec<T> {
  method: 'GET' | 'POST';
  url: string;
  token?: string;
  body?: unknown;
  okStatus: number;
  errorStatuses: readonly number[];
  conflict?: boolean;
  parse: (json: unknown) => json is T;
}

const TRANSPORT = { kind: 'transport' } as const;

async function read<T>(response: Response, spec: CallSpec<T>): Promise<ApiResult<T>> {
  const { status } = response;
  if (status === spec.okStatus) {
    const json: unknown = await response.json();
    return spec.parse(json) ? { kind: 'ok', body: json } : TRANSPORT;
  }
  if (status === 409 && spec.conflict === true) {
    const json: unknown = await response.json();
    const update = (json as { update?: unknown } | null)?.update;
    return isPlayerUpdate(update) ? { kind: 'conflict', update } : TRANSPORT;
  }
  // The status alone decides what happens next, so the error body is not read.
  return spec.errorStatuses.includes(status) ? { kind: 'error', status } : TRANSPORT;
}

async function call<T>(deps: ApiDeps, spec: CallSpec<T>): Promise<ApiResult<T>> {
  // Called unbound: the browser's functions reject `deps` as `this`.
  const { fetch, setTimeout, clearTimeout } = deps;
  let timer: unknown;
  try {
    const controller = new AbortController();
    // Also settles the call when `fetch` or the body read ignores the signal.
    const timedOut = new Promise<ApiResult<T>>((resolve) => {
      timer = setTimeout(() => {
        resolve(TRANSPORT);
        controller.abort();
      }, API_TIMEOUT_MS);
    });
    const headers: Record<string, string> = {};
    if (spec.token !== undefined) headers.Authorization = `Bearer ${spec.token}`;
    const init: RequestInit = {
      method: spec.method,
      headers,
      cache: 'no-store',
      signal: controller.signal,
    };
    if (spec.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(spec.body);
    }
    const answered = fetch(spec.url, init).then((response) => read(response, spec));
    return await Promise.race([answered, timedOut]);
  } catch {
    return TRANSPORT;
  } finally {
    clearTimeout(timer as never);
  }
}

/** `fetch` does not add the build-time base path on its own, unlike `Link` and the router. */
function gamesUrl(): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/api/games`;
}

function gameUrl(gameId: string): string {
  return `${gamesUrl()}/${encodeURIComponent(gameId)}`;
}

/** `POST /api/games`. Errors: 400. */
export function createGame(
  deps: ApiDeps,
  body: CreateGameRequest,
): Promise<ApiResult<CreateGameBody>> {
  return call(deps, {
    method: 'POST',
    url: gamesUrl(),
    body,
    okStatus: 201,
    errorStatuses: [400],
    parse: isCreateBody,
  });
}

/** `GET /api/games/{id}[?since=v]`. Errors: 401, 404, 410. */
export function getUpdate(
  deps: ApiDeps,
  gameId: string,
  seatToken: string,
  since?: number,
): Promise<ApiResult<PlayerUpdate>> {
  const query = since === undefined ? '' : `?since=${since}`;
  return call(deps, {
    method: 'GET',
    url: `${gameUrl(gameId)}${query}`,
    token: seatToken,
    okStatus: 200,
    errorStatuses: [401, 404, 410],
    parse: isPlayerUpdate,
  });
}

/** `POST /api/games/{id}/moves`. Conflict: 409. Errors: 400, 401, 403, 404, 410, 413, 422. */
export function submitMove(
  deps: ApiDeps,
  gameId: string,
  seatToken: string,
  body: MoveRequest,
): Promise<ApiResult<PlayerUpdate>> {
  return call(deps, {
    method: 'POST',
    url: `${gameUrl(gameId)}/moves`,
    token: seatToken,
    body,
    okStatus: 200,
    errorStatuses: [400, 401, 403, 404, 410, 413, 422],
    conflict: true,
    parse: isPlayerUpdate,
  });
}
