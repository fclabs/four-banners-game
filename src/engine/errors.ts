// Errors the engine throws on calls it cannot accept. Seats out of range and malformed battle
// input throw the built-in `RangeError` instead.

/** `createGame` was given an input it cannot start a game from. */
export class SetupError extends Error {
  override name = 'SetupError';
}

export type IllegalMoveReason = 'game-over' | 'not-your-turn' | 'unknown-move';

/** `applyMove` cannot accept the call; the state is unchanged. */
export class IllegalMoveError extends Error {
  override name = 'IllegalMoveError';
  readonly reason: IllegalMoveReason;

  constructor(reason: IllegalMoveReason, message: string) {
    super(message);
    this.reason = reason;
  }
}
