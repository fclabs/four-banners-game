// The errors of `GameService`. A message never holds a seed, a seat token, a hash or a card.
import type { PlayerUpdate } from '@/src/domain/types';

/** The longest part of a caller's game id that `GameNotFound` keeps. */
const MAX_ECHOED_GAME_ID = 64;

/** The sent version is not the latest and the request is not a retry. */
export class VersionConflict extends Error {
  override name = 'VersionConflict';
  /** The latest update, with the events after the sent version. */
  readonly update: PlayerUpdate;

  constructor(update: PlayerUpdate) {
    super(`Version conflict: the game is at version ${update.version}`);
    this.update = update;
  }
}

/** The move is not among the legal moves, or the game is over. */
export class IllegalMove extends Error {
  override name = 'IllegalMove';

  constructor() {
    super('Illegal move');
  }
}

export class NotYourTurn extends Error {
  override name = 'NotYourTurn';

  constructor() {
    super('Not your turn');
  }
}

/** The seat token is missing or is not the game's. */
export class Unauthorized extends Error {
  override name = 'Unauthorized';

  constructor() {
    super('Unauthorized');
  }
}

/** The game id is malformed or names no saved game. */
export class GameNotFound extends Error {
  override name = 'GameNotFound';
  readonly gameId: string;

  constructor(gameId: string) {
    const clipped = gameId.slice(0, MAX_ECHOED_GAME_ID);
    super(`Game not found: ${clipped}`);
    this.gameId = clipped;
  }
}

/** An argument is out of bounds. `reason` names it. */
export class InvalidRequest extends Error {
  override name = 'InvalidRequest';
  readonly reason: string;

  constructor(reason: string) {
    super(`Invalid request: ${reason}`);
    this.reason = reason;
  }
}

/** The game was saved by another engine version, or names a strategy that is not registered. */
export class GameUnsupported extends Error {
  override name = 'GameUnsupported';
  readonly gameId: string;

  constructor(gameId: string) {
    super(`Game not supported by this server: ${gameId}`);
    this.gameId = gameId;
  }
}
