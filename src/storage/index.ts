import type { Config } from '@/src/config';
import { FileObjectStore } from './file-store';
import { MemoryObjectStore } from './memory-store';
import type { ObjectStore } from './object-store';

// Next.js loads this module once for the routes and again for `instrumentation.ts`. The objects are
// kept on `globalThis` so that both see them. The store is not: each copy needs its own, so that it
// throws the error classes that its callers test with `instanceof`.
const MEMORY_OBJECTS = Symbol.for('four-banners.memory-objects');
const shared = globalThis as { [MEMORY_OBJECTS]?: Map<string, Uint8Array> };

/** Every `memory` call of this module copy returns it. */
let memoryStore: MemoryObjectStore | undefined;

/** Builds the store selected by `config.storageDriver`. */
export function createObjectStore(config: Config): ObjectStore {
  switch (config.storageDriver) {
    case 'memory':
      memoryStore ??= new MemoryObjectStore((shared[MEMORY_OBJECTS] ??= new Map()));
      return memoryStore;
    case 'file':
      return new FileObjectStore(config.fileStoreDir);
  }
}
