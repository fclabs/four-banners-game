// The public API of the engine. The data types are in `src/domain`.
export { resolveBattle } from './battle';
export { IllegalMoveError, SetupError, type IllegalMoveReason } from './errors';
export { applyMove, createGame, currentActor, legalMoves } from './game';
export { rankScores } from './ranking';
export { deriveRng } from './rng';
export { tableViewFor } from './view';
