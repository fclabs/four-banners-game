import { z } from 'zod';

/**
 * Runtime configuration from environment variables.
 *
 * `loadConfig(env)` validates an environment map and returns a frozen `Config`, or throws one
 * `ConfigError` listing every invalid variable. An empty value counts as unset.
 */

export type Config = Readonly<{
  storageDriver: 'memory' | 'file';
  fileStoreDir: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  retentionDays: number;
}>;

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

const STORAGE_DRIVERS = ['memory', 'file'] as const;
const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

// Keys are environment variable names, so a Zod issue path names the variable directly.
const envSchema = z.object({
  STORAGE_DRIVER: z.enum(STORAGE_DRIVERS).default('file'),
  FILE_STORE_DIR: z.string().default('.data/'),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  RETENTION_DAYS: z
    .string()
    .regex(/^[0-9]+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(3650))
    .default(365),
});

type EnvVar = keyof typeof envSchema.shape;

/**
 * Fixed problem descriptions. Error messages are built only from these, never from Zod's messages
 * or the received values, so no value can leak into a `ConfigError`.
 */
const PROBLEMS: Partial<Record<EnvVar, string>> = {
  STORAGE_DRIVER: `must be one of ${STORAGE_DRIVERS.join(', ')}`,
  LOG_LEVEL: `must be one of ${LOG_LEVELS.join(', ')}`,
  RETENTION_DAYS: 'must be a decimal integer (digits only) between 1 and 3650',
};

export function loadConfig(env: Record<string, string | undefined>): Config {
  const input = Object.fromEntries(
    Object.keys(envSchema.shape).map((name) => [name, env[name] === '' ? undefined : env[name]]),
  );

  const parsed = envSchema.safeParse(input);
  if (!parsed.success) {
    const names = new Set(parsed.error.issues.map((issue) => String(issue.path[0]) as EnvVar));
    const lines = [...names].map((name) => `  - ${name} ${PROBLEMS[name] ?? 'is invalid'}`);
    throw new ConfigError(`Invalid configuration:\n${lines.join('\n')}`);
  }

  const e = parsed.data;
  return Object.freeze({
    storageDriver: e.STORAGE_DRIVER,
    fileStoreDir: e.FILE_STORE_DIR,
    logLevel: e.LOG_LEVEL,
    retentionDays: e.RETENTION_DAYS,
  });
}

let cached: Config | undefined;

/** Returns `loadConfig(process.env)`, memoised after the first success. Errors are not cached. */
export function getConfig(): Config {
  cached ??= loadConfig(process.env);
  return cached;
}
