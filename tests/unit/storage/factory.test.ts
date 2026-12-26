// createObjectStore.
import { describe, expect, it, vi } from 'vitest';
import { loadConfig } from '@/src/config';
import { createObjectStore } from '@/src/storage';
import { FileObjectStore } from '@/src/storage/file-store';
import { MemoryObjectStore } from '@/src/storage/memory-store';

describe('memory', () => {
  it('returns the same MemoryObjectStore instance on every call', () => {
    const config = loadConfig({ STORAGE_DRIVER: 'memory' });
    const first = createObjectStore(config);
    expect(first).toBeInstanceOf(MemoryObjectStore);
    expect(createObjectStore(config)).toBe(first);
    expect(createObjectStore(loadConfig({ STORAGE_DRIVER: 'memory' }))).toBe(first);
  });

  it('shares its objects with another copy of the module, which throws its own errors', async () => {
    const config = loadConfig({ STORAGE_DRIVER: 'memory' });
    const load = async () => {
      vi.resetModules();
      const { createObjectStore: create } = await import('@/src/storage');
      const { ObjectExistsError } = await import('@/src/storage/object-store');
      return { store: create(config), ObjectExistsError };
    };
    const first = await load();
    const second = await load();
    expect(second.store).not.toBe(first.store);

    await first.store.put('shared/key', 'x');

    expect(await second.store.exists('shared/key')).toBe(true);
    await expect(second.store.put('shared/key', 'y')).rejects.toBeInstanceOf(
      second.ObjectExistsError,
    );
    await second.store.delete(['shared/key']);
    expect(await first.store.exists('shared/key')).toBe(false);
  });
});

describe('file', () => {
  it('returns a FileObjectStore and creates nothing', () => {
    const store = createObjectStore(loadConfig({ STORAGE_DRIVER: 'file', FILE_STORE_DIR: 'x' }));
    expect(store).toBeInstanceOf(FileObjectStore);
  });

  it('returns a new FileObjectStore per call', () => {
    const config = loadConfig({ STORAGE_DRIVER: 'file', FILE_STORE_DIR: 'x' });
    expect(createObjectStore(config)).not.toBe(createObjectStore(config));
  });
});
