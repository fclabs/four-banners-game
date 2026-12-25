// The public API of the players. The data types they share with the engine are in `src/domain`.
export { extendHistory } from './history';
export { createAiPlayer, createHumanPlayer } from './player';
export { DEFAULT_STRATEGY, STRATEGY_NAMES, UnknownStrategyError, getStrategy } from './registry';
export type { AIStrategy, Decision, DecisionContext, Player } from './types';
