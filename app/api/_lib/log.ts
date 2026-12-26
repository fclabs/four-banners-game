// One JSON line per request, and one more on a 500. A line holds only the fields built here: never a
// token, header, body, hand, seed or hash.
import type { Config } from '@/src/config';
import type { PlayerUpdate } from '@/src/domain/types';
import { HUMAN_SEAT } from '@/src/service/player-view';
import { toErrorResponse } from './errors';
import { jsonResponse } from './http';

export type LogLevel = 'info' | 'error';

/** Writes one line at a level. */
export type LogSink = (level: LogLevel, line: Record<string, unknown>) => void;

export const consoleLog: LogSink = (level, line) => {
  const write = level === 'error' ? console.error : console.log;
  write(JSON.stringify(line));
};

export interface LogDeps {
  getConfig: () => Config;
  /** Milliseconds, for durations. */
  now: () => number;
  log: LogSink;
}

/** What a route learns about the request before it may fail. */
export interface RequestFields {
  gameId: string | null;
  fromVersion: number | null;
}

export interface RouteResult {
  status: number;
  body: unknown;
  /** The update the body carries. */
  update: PlayerUpdate;
}

const MAX_ERROR_MESSAGE = 500;

function logsRequests(deps: LogDeps): boolean {
  try {
    const { logLevel } = deps.getConfig();
    return logLevel === 'debug' || logLevel === 'info';
  } catch {
    // An invalid configuration must not hide the request that failed on it.
    return true;
  }
}

/** Runs a route, turns a throw into its error response, and logs the request. */
export async function withRequestLog(
  route: string,
  deps: LogDeps,
  run: (fields: RequestFields) => Promise<RouteResult>,
): Promise<Response> {
  const start = deps.now();
  const fields: RequestFields = { gameId: null, fromVersion: null };
  let status: number;
  let body: unknown;
  let update: PlayerUpdate | undefined;
  let errorCode: string | null = null;
  let failure: unknown;

  try {
    ({ status, body, update } = await run(fields));
  } catch (error) {
    const response = toErrorResponse(error);
    ({ status, body } = response);
    update = response.body.update;
    errorCode = response.body.error.code;
    failure = error;
  }

  const { gameId, fromVersion } = fields;
  if (logsRequests(deps)) {
    deps.log('info', {
      route,
      gameId,
      seat: update === undefined ? null : HUMAN_SEAT,
      fromVersion,
      toVersion: update?.version ?? null,
      aiMoves:
        update?.events.filter((event) => event.type === 'card-placed' && event.seat !== HUMAN_SEAT)
          .length ?? null,
      status,
      durationMs: Math.round(deps.now() - start),
      errorCode,
    });
  }
  if (errorCode === 'internal') {
    const error = failure instanceof Error ? failure : undefined;
    deps.log('error', {
      route,
      gameId,
      errorName: error?.name ?? typeof failure,
      errorMessage: (error?.message ?? String(failure)).slice(0, MAX_ERROR_MESSAGE),
      stack: error?.stack ?? null,
    });
  }
  return jsonResponse(status, body);
}
