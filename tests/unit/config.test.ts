// Configuration (FR-432; VC-431, configuration half).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigError, loadConfig } from '@/src/config';

type Env = Record<string, string | undefined>;

const DEFAULTS = {
  storageDriver: 'file',
  fileStoreDir: '.data/',
  logLevel: 'info',
  retentionDays: 365,
};

/** Runs `loadConfig(env)`, expects a `ConfigError`, and returns its message. */
function configMessage(env: Env): string {
  try {
    loadConfig(env);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as ConfigError).message;
  }
  throw new Error('expected loadConfig to throw ConfigError');
}

/** The variable names listed in a `ConfigError` message, one per `  - NAME` line. */
function listedVariables(message: string): string[] {
  return [...message.matchAll(/^ {2}- ([A-Z_]+) /gm)].map((m) => m[1]).sort();
}

describe('loadConfig', () => {
  it('returns the frozen defaults for an empty environment', () => {
    const config = loadConfig({});
    expect(config).toEqual(DEFAULTS);
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('treats empty values as unset', () => {
    const env = { STORAGE_DRIVER: '', FILE_STORE_DIR: '', LOG_LEVEL: '', RETENTION_DAYS: '' };
    expect(loadConfig(env)).toEqual(DEFAULTS);
  });

  it('reads every variable', () => {
    const env = {
      STORAGE_DRIVER: 'memory',
      FILE_STORE_DIR: '/data',
      LOG_LEVEL: 'debug',
      RETENTION_DAYS: '30',
    };
    expect(loadConfig(env)).toEqual({
      storageDriver: 'memory',
      fileStoreDir: '/data',
      logLevel: 'debug',
      retentionDays: 30,
    });
  });

  it.each(['1', '3650'])('accepts RETENTION_DAYS=%j', (value) => {
    expect(loadConfig({ RETENTION_DAYS: value }).retentionDays).toBe(Number(value));
  });

  it('names RETENTION_DAYS and not the value for RETENTION_DAYS=0', () => {
    expect(configMessage({ RETENTION_DAYS: '0' })).toBe(
      'Invalid configuration:\n  - RETENTION_DAYS must be a decimal integer (digits only) between 1 and 3650',
    );
  });

  it('names STORAGE_DRIVER and not the value for STORAGE_DRIVER=blob', () => {
    const message = configMessage({ STORAGE_DRIVER: 'blob' });
    expect(listedVariables(message)).toEqual(['STORAGE_DRIVER']);
    expect(message).not.toContain('blob');
  });

  it.each([
    ['LOG_LEVEL', 'trace'],
    ['RETENTION_DAYS', '3651'],
    ['RETENTION_DAYS', '1.5'],
    ['RETENTION_DAYS', 'abc'],
    ['RETENTION_DAYS', ' 365'],
  ])('rejects %s=%j naming that variable', (name, value) => {
    expect(listedVariables(configMessage({ [name]: value }))).toEqual([name]);
  });

  it('names every invalid variable in one error, without any value', () => {
    const message = configMessage({ STORAGE_DRIVER: 'value-1', LOG_LEVEL: 'value-2' });
    expect(listedVariables(message)).toEqual(['LOG_LEVEL', 'STORAGE_DRIVER']);
    expect(message).not.toContain('value-');
  });
});

describe('getConfig', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('memoises a success', async () => {
    const { getConfig } = await import('@/src/config');
    vi.stubEnv('LOG_LEVEL', 'warn');
    const first = getConfig();
    vi.stubEnv('LOG_LEVEL', 'error');
    expect(getConfig()).toBe(first);
    expect(first.logLevel).toBe('warn');
  });

  it('does not cache a failure', async () => {
    const { getConfig, ConfigError: FreshConfigError } = await import('@/src/config');
    vi.stubEnv('LOG_LEVEL', 'trace');
    expect(() => getConfig()).toThrow(FreshConfigError);
    vi.stubEnv('LOG_LEVEL', 'warn');
    expect(getConfig().logLevel).toBe('warn');
  });
});
