// Errors of the state layer. A message holds at most a game id, a version and the name of the failed
// check: never a seed, a hand, a token hash or a document body. A stored document that cannot be read
// raises the storage layer's `CorruptObjectError`.

export class InvalidGameIdError extends Error {
  override name = 'InvalidGameIdError';
  readonly gameId: string;

  constructor(gameId: string) {
    super(`Invalid game id: "${gameId}"`);
    this.gameId = gameId;
  }
}

/** The game's `meta.json` or commit 0 is missing. */
export class GameNotFoundError extends Error {
  override name = 'GameNotFoundError';
  readonly gameId: string;

  constructor(gameId: string) {
    super(`Game not found: ${gameId}`);
    this.gameId = gameId;
  }
}

/** `create` found a game already stored under this id. */
export class GameExistsError extends Error {
  override name = 'GameExistsError';
  readonly gameId: string;

  constructor(gameId: string) {
    super(`Game already exists: ${gameId}`);
    this.gameId = gameId;
  }
}

/** The game exists, but not this version of it. */
export class CommitNotFoundError extends Error {
  override name = 'CommitNotFoundError';
  readonly gameId: string;
  readonly version: number;

  constructor(gameId: string, version: number) {
    super(`Commit ${version} not found in game ${gameId}`);
    this.gameId = gameId;
    this.version = version;
  }
}

/** Another commit with this version was stored first. */
export class CommitConflictError extends Error {
  override name = 'CommitConflictError';
  readonly gameId: string;
  readonly version: number;

  constructor(gameId: string, version: number) {
    super(`Commit ${version} already exists in game ${gameId}`);
    this.gameId = gameId;
    this.version = version;
  }
}

/** A document to be written is not valid. `reason` names the failed check, never a value. */
export class InvalidCommitError extends Error {
  override name = 'InvalidCommitError';
  readonly reason: string;

  constructor(reason: string) {
    super(`Invalid document: ${reason}`);
    this.reason = reason;
  }
}
