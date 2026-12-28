// Bodies of the HTTP API, typed here because the UI may not import `app/api/_lib` (BR-504).
import type { PlayerUpdate } from '@/src/domain/types';

/** `POST /api/games` request body. */
export interface CreateGameRequest {
  humanName: string;
  aiCount: number;
  length?: 'full' | 'short';
}

/** `POST /api/games` 201 body. */
export interface CreateGameBody {
  gameId: string;
  seatToken: string;
  update: PlayerUpdate;
}

/** `POST /api/games/{id}/moves` request body. */
export interface MoveRequest {
  version: number;
  moveId: string;
  clientRequestId: string;
}

/** Body of an error response. Only a 409 carries `update`. */
export interface ErrorBody {
  error: { code: string; message: string };
  update?: PlayerUpdate;
}
