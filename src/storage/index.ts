import type { Config } from '@/src/config';
import { FileObjectStore } from './file-store';
import { MemoryObjectStore } from './memory-store';
import type { ObjectStore } from './object-store';

/** The process-wide memory store: every `memory` call shares it. */
let memoryStore: MemoryObjectStore | undefined;

/** Builds the store selected by `config.storageDriver`. */
export function createObjectStore(config: Config): ObjectStore {
  switch (config.storageDriver) {
    case 'memory':
      memoryStore ??= new MemoryObjectStore();
      return memoryStore;
    case 'file':
      return new FileObjectStore(config.fileStoreDir);
  }
}
