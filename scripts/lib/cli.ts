// The options of the two commands. Everything is checked before any game is played.
import { MAX_PLAYERS, MIN_PLAYERS } from '@/src/domain/rules';
import {
  DEFAULT_STRATEGY,
  UnknownStrategyError,
  getStrategy,
  type AIStrategy,
} from '@/src/players';

/** A problem with the command line, described in one line. */
export class UsageError extends Error {
  override name = 'UsageError';
}

/** Reads `--name value` pairs; only the names in `allowed` are options. */
function readOptions(argv: readonly string[], allowed: readonly string[]): Map<string, string> {
  const options = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 2) {
    const option = argv[i]!;
    if (!allowed.includes(option)) {
      throw new UsageError(`unknown option ${JSON.stringify(option)}`);
    }
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new UsageError(`option ${option} needs a value`);
    }
    options.set(option, value);
  }
  return options;
}

function integer(
  options: ReadonlyMap<string, string>,
  option: string,
  fallback: number,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
): number {
  const text = options.get(option);
  if (text === undefined) {
    return fallback;
  }
  const value = Number(text);
  if (!/^\d+$/.test(text) || value < min || value > max) {
    const range = max === Number.MAX_SAFE_INTEGER ? `of at least ${min}` : `from ${min} to ${max}`;
    throw new UsageError(`${option} must be an integer ${range}, got ${JSON.stringify(text)}`);
  }
  return value;
}

function strategy(name: string): AIStrategy {
  try {
    return getStrategy(name);
  } catch (error) {
    if (error instanceof UnknownStrategyError) {
      throw new UsageError(error.message);
    }
    throw error;
  }
}

function players(options: ReadonlyMap<string, string>): number {
  return integer(options, '--players', 4, MIN_PLAYERS, MAX_PLAYERS);
}

export function parseSimulateArgs(argv: readonly string[]) {
  const options = readOptions(argv, ['--players', '--games', '--strategies', '--seed']);
  const names = (options.get('--strategies') ?? DEFAULT_STRATEGY).split(',');
  if (names.includes('')) {
    throw new UsageError('--strategies holds an empty strategy name');
  }
  return {
    strategies: names.map(strategy),
    players: players(options),
    games: integer(options, '--games', 100, 1),
    seed: options.get('--seed') ?? 'sim',
  };
}

export function parseEvalArgs(argv: readonly string[]) {
  const options = readOptions(argv, ['--a', '--b', '--players', '--deals', '--seed']);
  const required = (option: string): AIStrategy => {
    const name = options.get(option);
    if (name === undefined) {
      throw new UsageError(`option ${option} is required`);
    }
    return strategy(name);
  };
  return {
    a: required('--a'),
    b: required('--b'),
    players: players(options),
    deals: integer(options, '--deals', 200, 1),
    seed: options.get('--seed') ?? 'eval',
  };
}

/** Runs a command: a usage problem becomes one line on stderr and exit code 1. */
export async function runCommand(command: (argv: string[]) => void | Promise<void>): Promise<void> {
  try {
    await command(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof UsageError)) {
      throw error;
    }
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
