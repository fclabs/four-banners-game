// The strategies a player can be given, by name.
import { heuristicV1 } from './heuristic-v1';
import { montecarloV1 } from './montecarlo-v1';
import { randomV1 } from './random-v1';
import type { AIStrategy } from './types';

const STRATEGIES: ReadonlyMap<string, AIStrategy> = new Map(
  [randomV1, heuristicV1, montecarloV1].map((strategy) => [strategy.name, strategy]),
);

export const STRATEGY_NAMES: readonly string[] = Object.freeze([...STRATEGIES.keys()]);

export const DEFAULT_STRATEGY: string = montecarloV1.name;

export class UnknownStrategyError extends Error {
  override name = 'UnknownStrategyError';

  constructor(strategy: string) {
    super(`unknown strategy "${strategy}"; registered: ${STRATEGY_NAMES.join(', ')}`);
  }
}

export function getStrategy(name: string): AIStrategy {
  const strategy = STRATEGIES.get(name);
  if (strategy === undefined) {
    throw new UnknownStrategyError(name);
  }
  return strategy;
}
