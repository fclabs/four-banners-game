// pnpm eval --a NAME --b NAME [--players N] [--deals D] [--seed text]
import { parseEvalArgs, runCommand } from './lib/cli';
import { evaluate } from './lib/evaluation';
import type { Timing } from './lib/timing';

function describeTiming({ meanMs, maxMs }: Timing): string {
  return `mean ${meanMs.toFixed(4)} ms, max ${maxMs.toFixed(3)} ms`;
}

runCommand((argv) => {
  const options = parseEvalArgs(argv);
  const { a, b, players, deals, seed } = options;
  const { meanDifference, standardError, timing } = evaluate(options);

  console.log(`a=${a.name} b=${b.name}, ${players} players, ${deals} deals, seed "${seed}"`);
  console.log(`mean difference (a - b): ${meanDifference.toFixed(4)}`);
  console.log(`standard error:          ${standardError.toFixed(4)}`);
  console.log(`a decision time: ${describeTiming(timing.a)}`);
  console.log(`b decision time: ${describeTiming(timing.b)}`);
});
