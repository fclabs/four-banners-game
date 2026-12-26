// Builds the service from the configuration. Nothing else in the HTTP layer touches the store.
import { getConfig } from '@/src/config';
import { GameService } from '@/src/service/game-service';
import { GameStateManager } from '@/src/state/game-state-manager';
import { createObjectStore } from '@/src/storage';

let cached: GameService | undefined;

/** Built on the first successful call. A failure is thrown and not kept, so the next call retries. */
export function getService(): GameService {
  cached ??= new GameService({ state: new GameStateManager(createObjectStore(getConfig())) });
  return cached;
}
