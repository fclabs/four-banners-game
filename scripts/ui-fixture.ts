// pnpm tsx scripts/ui-fixture.ts <round|end> <rivals> <name>
//
// Plays a game on the file store (`FILE_STORE_DIR`) up to the start of the player's turns in a
// round, or to the end, so that its screens can be opened in a browser.
import { SLOT_KEY, type Slot } from '@/app/_client/slot';
import { loadConfig } from '@/src/config';
import { GameService } from '@/src/service/game-service';
import { GameStateManager } from '@/src/state/game-state-manager';
import { FileObjectStore } from '@/src/storage/file-store';
import { runCommand, UsageError } from './lib/cli';

const USAGE = 'usage: ui-fixture.ts <round|end> <rivals 1-5> <name of 1-40 characters>';

runCommand(async (argv) => {
  const [until = '', rivals = '', name = '', ...rest] = argv;
  const round = until === 'end' ? Infinity : Number(until);
  const aiCount = Number(rivals);
  const trimmed = name.trim();
  const valid =
    rest.length === 0 &&
    (until === 'end' || /^[1-9]\d*$/.test(until)) &&
    /^[1-5]$/.test(rivals) &&
    trimmed.length >= 1 &&
    trimmed.length <= 40;
  if (!valid) throw new UsageError(USAGE);

  const { fileStoreDir } = loadConfig(process.env);
  const service = new GameService({
    state: new GameStateManager(new FileObjectStore(fileStoreDir)),
  });

  const created = await service.createGame({ humanName: trimmed, aiCount });
  const { gameId, seatToken } = created;
  let { update } = created;
  if (until !== 'end' && round > update.view.rounds) {
    throw new UsageError(`a game against ${aiCount} has ${update.view.rounds} rounds`);
  }

  while (update.view.phase !== 'game-over' && update.view.round < round) {
    update = await service.submitMove(gameId, seatToken, {
      version: update.version,
      moveId: update.legalMoves[0]!.id,
      clientRequestId: `fixture-${update.version}`,
    });
  }

  const slot: Slot = { gameId, seatToken, finished: false };
  console.log(`game id: ${gameId}`);
  console.log(`localStorage ${SLOT_KEY}: ${JSON.stringify(slot)}`);
});
