// pnpm simulate [--players N] [--games G] [--strategies a,b,...] [--seed text]
import { parseSimulateArgs, runCommand } from './lib/cli';
import { runSimulation } from './lib/simulation';

runCommand((argv) => {
  const options = parseSimulateArgs(argv);
  const { rows, timing } = runSimulation(options);

  console.log(`${options.games} games, ${options.players} players, seed "${options.seed}"`);
  console.table(
    rows.map(({ seat, strategy, meanScore, winShare }) => ({
      seat,
      strategy,
      'mean score': meanScore.toFixed(2),
      'win share': winShare.toFixed(3),
      'mean ms': timing[seat]!.meanMs.toFixed(4),
      'max ms': timing[seat]!.maxMs.toFixed(3),
    })),
  );
});
