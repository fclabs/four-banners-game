import { describe, expect, it } from 'vitest';
import { deriveRng } from '@/src/engine/rng';

const draw = (seed: string, ...labels: (string | number)[]) => {
  const rng = deriveRng(seed, ...labels);
  return Array.from({ length: 1000 }, () => rng.int(0, 2 ** 32 - 1));
};

describe('deriveRng', () => {
  it('gives the same values for the same seed and labels', () => {
    expect(draw('seed', 'deal', 1)).toEqual(draw('seed', 'deal', 1));
  });

  it('gives different values for different seeds or labels', () => {
    const base = draw('seed', 'deal', 1);
    expect(draw('seed', 'deal', 2)).not.toEqual(base);
    expect(draw('seed', 'dealer')).not.toEqual(base);
    expect(draw('other', 'deal', 1)).not.toEqual(base);
  });

  it('matches the values of the reference implementation', () => {
    expect(draw('fixture', 'deal', 1).slice(0, 5)).toEqual([
      2182406504, 2074052902, 1157998616, 3742804619, 4245057361,
    ]);
  });

  it('keeps int within its bounds and reaches both ends', () => {
    const rng = deriveRng('seed', 'bounds');
    const seen = new Set(Array.from({ length: 1000 }, () => rng.int(-2, 3)));
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2, 3]);
    expect(rng.int(7, 7)).toBe(7);
  });

  it('shuffles into a permutation without changing the input', () => {
    const items = Object.freeze(Array.from({ length: 48 }, (_, i) => i));
    const shuffled = deriveRng('seed', 'shuffle').shuffle(items);

    expect(shuffled).not.toEqual(items);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items);
    expect(items).toEqual(Array.from({ length: 48 }, (_, i) => i));
  });
});
