/** Time spent inside `choose`, over a set of decisions. */
export interface Timing {
  meanMs: number;
  maxMs: number;
}

/** Gathers decision times one by one, so that no list of all of them is kept. */
export function createTimingTally(): { add(times: readonly number[]): void; result(): Timing } {
  let count = 0;
  let total = 0;
  let max = 0;
  return {
    add(times) {
      for (const time of times) {
        count += 1;
        total += time;
        max = Math.max(max, time);
      }
    },
    result: () => ({ meanMs: count === 0 ? 0 : total / count, maxMs: max }),
  };
}
