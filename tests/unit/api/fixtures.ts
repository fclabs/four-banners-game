// The handlers on a memory (or given) store, with captured logs. Every response goes through
// `send`, which checks its headers and its schema.
import { expect } from 'vitest';
import type { HandlerDeps } from '@/app/api/_lib/handlers';
import { createGameHandler, getGameHandler, submitMoveHandler } from '@/app/api/_lib/handlers';
import type { LogLevel } from '@/app/api/_lib/log';
import {
  CreateGameResponseSchema,
  ErrorResponseSchema,
  PlayerUpdateResponseSchema,
} from '@/app/api/_lib/schemas';
import { loadConfig } from '@/src/config';
import type { PlayerUpdate } from '@/src/domain/types';
import { GameService } from '@/src/service/game-service';
import { GameStateManager } from '@/src/state/game-state-manager';
import { MemoryObjectStore } from '@/src/storage/memory-store';
import type { ObjectStore } from '@/src/storage/object-store';
import { storedKeys } from '../service/fixtures';

export const BASE = 'http://localhost/api/games';

export interface LogEntry {
  level: LogLevel;
  line: Record<string, unknown>;
}

export interface Answer {
  status: number;
  // The schema check in `send` stands for the type.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

export interface SendOptions {
  token?: string;
  /** Replaces the `Authorization` header; `null` sends none. */
  authorization?: string | null;
  /** A string or bytes are sent as they are; anything else as JSON. */
  body?: unknown;
  contentType?: string;
  headers?: Record<string, string>;
}

export function harness(
  options: { store?: ObjectStore; env?: Record<string, string>; deps?: Partial<HandlerDeps> } = {},
) {
  const store = options.store ?? new MemoryObjectStore();
  const state = new GameStateManager(store);
  const service = new GameService({ state });
  const logs: LogEntry[] = [];
  const tokens: string[] = [];
  let clock = 0;
  const deps: HandlerDeps = {
    getService: () => service,
    getConfig: () => loadConfig(options.env ?? {}),
    now: () => (clock += 5),
    log: (level, line) => logs.push({ level, line }),
    ...options.deps,
  };

  async function send(
    route: 'create' | 'get' | 'move',
    id: string,
    { token, authorization, body, contentType, headers = {} }: SendOptions = {},
    query = '',
  ): Promise<Answer> {
    const auth = authorization !== undefined ? authorization : token && `Bearer ${token}`;
    const init: RequestInit = { headers: { ...headers } };
    const sent = init.headers as Record<string, string>;
    if (auth) sent.authorization = auth;
    if (route !== 'get') {
      init.method = 'POST';
      sent['content-type'] = contentType ?? 'application/json';
      init.body =
        typeof body === 'string' || body instanceof Uint8Array
          ? (body as BodyInit)
          : JSON.stringify(body);
    }
    const context = { params: Promise.resolve({ id }) };
    let response: Response;
    if (route === 'create') {
      response = await createGameHandler(new Request(BASE, init), deps);
    } else if (route === 'get') {
      response = await getGameHandler(new Request(`${BASE}/${id}${query}`, init), context, deps);
    } else {
      response = await submitMoveHandler(new Request(`${BASE}/${id}/moves`, init), context, deps);
    }

    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type')).toBe('application/json');
    const json: unknown = await response.json();
    const schema = !response.ok
      ? ErrorResponseSchema
      : route === 'create'
        ? CreateGameResponseSchema
        : PlayerUpdateResponseSchema;
    expect(schema.safeParse(json).error).toBeUndefined();
    return { status: response.status, body: json };
  }

  async function create(aiCount = 2, humanName = 'Ana') {
    const answer = await send('create', '', { body: { humanName, aiCount } });
    expect(answer.status).toBe(201);
    const { gameId, seatToken, update } = answer.body as {
      gameId: string;
      seatToken: string;
      update: PlayerUpdate;
    };
    tokens.push(seatToken);
    return { gameId, token: seatToken, update };
  }

  function moveBody(update: PlayerUpdate, extra: Record<string, unknown> = {}) {
    return {
      version: update.version,
      moveId: update.legalMoves[0]!.id,
      clientRequestId: `move-${update.version}`,
      ...extra,
    };
  }

  /** BR-407: no captured line holds a seat token, a seed or a token hash of any stored game. */
  async function expectNoSecretsLogged(): Promise<void> {
    const secrets = [...tokens];
    for (const key of await storedKeys({ store: store as MemoryObjectStore, state, service })) {
      const [, gameId, file] = key.split('/');
      if (file !== 'meta.json') continue;
      const meta = await state.loadMeta(gameId!);
      secrets.push(...meta.seatTokenHashes.filter((hash) => hash !== null));
      const first = await state.load(gameId!, 0).catch(() => null);
      if (first) secrets.push(first.state.seed);
    }
    const text = JSON.stringify(logs);
    for (const secret of secrets) expect(text).not.toContain(secret);
  }

  return {
    store,
    state,
    service,
    logs,
    tokens,
    deps,
    send,
    create,
    moveBody,
    expectNoSecretsLogged,
  };
}
