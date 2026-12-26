// The single error → HTTP response mapping: only this module holds error statuses and messages.
import type { PlayerUpdate } from '@/src/domain/types';
import {
  GameNotFound,
  GameUnsupported,
  IllegalMove,
  InvalidRequest,
  NotYourTurn,
  Unauthorized,
  VersionConflict,
} from '@/src/service/errors';

/** Status and fixed message of every error code. */
const ERRORS = {
  invalid_request: { status: 400, message: 'Invalid request' },
  unauthorized: { status: 401, message: 'Missing or invalid seat token' },
  not_your_turn: { status: 403, message: 'It is not your turn' },
  game_not_found: { status: 404, message: 'Game not found' },
  version_conflict: { status: 409, message: 'The game has moved on; see update' },
  game_unsupported: { status: 410, message: 'This game can no longer be played on this server' },
  payload_too_large: { status: 413, message: 'Request body too large' },
  illegal_move: { status: 422, message: 'That move is not legal now' },
  internal: { status: 500, message: 'Internal error' },
} as const;

export type ErrorCode = keyof typeof ERRORS;

export const ERROR_CODES = Object.keys(ERRORS) as [ErrorCode, ...ErrorCode[]];

/** A request that failed the HTTP layer's own checks, before the service is called. */
export class RequestError extends Error {
  override name = 'RequestError';

  constructor(readonly code: 'unauthorized' | 'game_not_found' | 'payload_too_large') {
    super(code);
  }
}

export interface ErrorBody {
  error: { code: ErrorCode; message: string };
  /** Only on `version_conflict`. */
  update?: PlayerUpdate;
}

export interface ErrorResult {
  status: number;
  body: ErrorBody;
}

function result(code: ErrorCode, message: string = ERRORS[code].message): ErrorResult {
  return { status: ERRORS[code].status, body: { error: { code, message } } };
}

function codeOf(error: unknown): ErrorCode {
  if (error instanceof RequestError) return error.code;
  if (error instanceof Unauthorized) return 'unauthorized';
  if (error instanceof NotYourTurn) return 'not_your_turn';
  if (error instanceof GameNotFound) return 'game_not_found';
  if (error instanceof GameUnsupported) return 'game_unsupported';
  if (error instanceof IllegalMove) return 'illegal_move';
  return 'internal';
}

/** Maps any thrown value. An unrecognised one is `internal`, and nothing of it reaches the body. */
export function toErrorResponse(error: unknown): ErrorResult {
  if (error instanceof InvalidRequest) {
    return result('invalid_request', `${ERRORS.invalid_request.message}: ${error.reason}`);
  }
  if (error instanceof VersionConflict) {
    const conflict = result('version_conflict');
    return { ...conflict, body: { ...conflict.body, update: error.update } };
  }
  return result(codeOf(error));
}
