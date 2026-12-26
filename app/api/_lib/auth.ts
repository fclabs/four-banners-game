// Game id format and seat auth header. Both run before the body is read and before any storage I/O.
import { GAME_ID_PATTERN } from '@/src/state/keys';
import { RequestError } from './errors';

/** `Bearer <token>`: the scheme in any case, one space, 1–256 base64url characters. */
const BEARER = /^bearer ([A-Za-z0-9_-]{1,256})$/i;

export function assertGameIdFormat(id: string): void {
  if (!GAME_ID_PATTERN.test(id)) throw new RequestError('game_not_found');
}

/** The seat token of the `Authorization` header. */
export function parseBearer(headers: Headers): string {
  const token = BEARER.exec(headers.get('authorization') ?? '')?.[1];
  if (token === undefined) throw new RequestError('unauthorized');
  return token;
}
