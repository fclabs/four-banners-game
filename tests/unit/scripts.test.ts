import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { evaluate, summarizeDeals } from '@/scripts/lib/evaluation';
import { playMatch } from '@/scripts/lib/match';
import { runSimulation } from '@/scripts/lib/simulation';
import { roundSizes } from '@/src/domain/rules';
import { getStrategy, type AIStrategy } from '@/src/players';

const random = getStrategy('random-v1');

const heuristic = getStrategy('heuristic-v1');

const VIEW_FIELDS = [
  'gameId',
  'seat',
  'seats',
  'phase',
  'round',
  'rounds',
  'cardsPerPlayer',
  'maxPerPile',
  'pileCount',
  'dealer',
  'toAct',
  'trump',
  'hand',
  'piles',
  'pileCounts',
  'handCounts',
  'placements',
  'scores',
];

describe('playMatch', () => {
  it('hands a strategy its view and history, and never the game seed', () => {
    const seed = 'very-secret-seed';
    let decisions = 0;
    let remembered = 0;
    const spy: AIStrategy = {
      name: 'spy-v1',
      choose(view, moves, rng, knowledge) {
        decisions += 1;
        remembered = knowledge.history.length;
        expect(Object.keys(view).sort()).toEqual([...VIEW_FIELDS].sort());
        expect(Object.keys(knowledge).sort()).toEqual(['history', 'resolveBattle']);
        expect(JSON.stringify([view, moves, rng, knowledge])).not.toContain(seed);
        return random.choose(view, moves, rng, knowledge);
      },
    };

    const { decisionMs } = playMatch({ strategies: [spy, spy, spy], seed, gameId: 'game-0' });

    const placements = 3 * roundSizes(3).reduce((sum, size) => sum + size, 0);
    expect(decisions).toBe(placements);
    expect(decisionMs.flat()).toHaveLength(placements);
    expect(remembered).toBeGreaterThan(0);
  });
});

describe('deals', () => {
  /** The trump and dealt hands of every round, as seen by `strategy` at all seats. */
  function deals(strategy: AIStrategy, players: number): string[] {
    const seen: string[] = [];
    const watching: AIStrategy = {
      name: 'watching-v1',
      choose(view, moves, rng, knowledge) {
        // Nothing placed by this seat yet: the hand is as dealt.
        if (view.piles.every((pile) => pile.length === 0)) {
          seen.push(JSON.stringify([view.round, view.seat, view.trump, view.hand]));
        }
        return strategy.choose(view, moves, rng, knowledge);
      },
    };
    const strategies = Array.from({ length: players }, () => watching);
    playMatch({ strategies, seed: 'same-cards', gameId: 'game-0' });
    return seen;
  }

  it.each([2, 3, 4, 5, 6])('do not depend on the strategies, %i players', (players) => {
    const dealt = deals(random, players);

    expect(dealt).toHaveLength(players * roundSizes(players).length);
    expect(deals(heuristic, players)).toEqual(dealt);
  });
});

describe('runSimulation', () => {
  const options = { strategies: [random], players: 4, games: 3, seed: 'sim' };

  it('gives one row per seat, with win shares adding up to 1', () => {
    const { rows, timing } = runSimulation(options);

    expect(rows.map(({ seat, strategy }) => [seat, strategy])).toEqual(
      [0, 1, 2, 3].map((seat) => [seat, 'random-v1']),
    );
    expect(timing).toHaveLength(4);
    expect(rows.reduce((sum, { winShare }) => sum + winShare, 0)).toBeCloseTo(1, 10);
  });

  it('repeats itself for the same seed', () => {
    expect(runSimulation(options).rows).toEqual(runSimulation(options).rows);
  });
});

describe('evaluation', () => {
  it.each([2, 3, 4, 5, 6])('finds no difference between equal sides, %i players', (players) => {
    for (const side of [random, heuristic]) {
      const result = evaluate({ a: side, b: side, players, deals: 3, seed: 'eval' });

      expect(result.meanDifference).toBe(0);
      expect(result.standardError).toBe(0);
    }
  });

  it('summarizes deals by their differences', () => {
    const deals = [
      [
        [3, 1],
        [1, 3],
      ],
      [
        [2, 2],
        [2, 2],
      ],
    ];

    expect(summarizeDeals(deals)).toEqual({ meanDifference: 1, standardError: 1 });
    expect(summarizeDeals(deals.slice(0, 1))).toEqual({ meanDifference: 2, standardError: 0 });
  });
});

describe('command line errors', () => {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const sides = ['--a', 'random-v1', '--b', 'random-v1'];

  it.each<[script: string, args: string[], problem: string]>([
    ['simulate', ['--players', '7'], '--players'],
    ['simulate', ['--games', '0'], '--games'],
    ['simulate', ['--games', '1.5'], '--games'],
    ['eval', [...sides, '--deals', 'x'], '--deals'],
    ['simulate', ['--strategies', 'nope'], '"nope"'],
    ['simulate', ['--strategies', 'random-v1,,random-v1'], 'empty strategy name'],
    ['simulate', ['--strategies', 'a,,b'], 'empty strategy name'],
    ['simulate', ['--what', '1'], '"--what"'],
    ['simulate', ['--seed'], '--seed'],
    ['eval', [...sides, '--seed'], '--seed'],
    ['eval', ['--a', 'random-v1'], '--b'],
    ['eval', ['--b', 'random-v1'], '--a'],
    ['eval', ['--a', 'random-v1', '--b', ''], '""'],
  ])('%s %j fails with one line', (script, args, problem) => {
    const run = spawnSync(process.execPath, ['--import', 'tsx', `scripts/${script}.ts`, ...args], {
      cwd: root,
      encoding: 'utf8',
    });

    expect(run.status).toBe(1);
    expect(run.stderr.split('\n')).toEqual([expect.stringContaining(problem), '']);
    // A game played would end in a report.
    expect(run.stdout).toBe('');
  });
});
