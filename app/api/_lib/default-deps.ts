import { getConfig } from '@/src/config';
import type { HandlerDeps } from './handlers';
import { consoleLog } from './log';
import { getService } from './service-factory';

export const defaultDeps: HandlerDeps = {
  getService,
  getConfig,
  now: () => performance.now(),
  log: consoleLog,
};
