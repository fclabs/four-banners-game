// VC-430: the schedule and the startup hook, with the cleanup itself replaced.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const run = vi.fn<() => Promise<void>>();

beforeEach(() => {
  // A new module instance each time, so each test has its own "started" flag.
  vi.resetModules();
  run.mockReset().mockResolvedValue(undefined);
  vi.doMock('@/app/api/_lib/cleanup', () => ({
    CLEANUP_ROUTE: 'cron/cleanup',
    runScheduledCleanup: run,
  }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const HOUR = 3_600_000;

async function start() {
  const { startCleanupScheduler } = await import('@/app/api/_lib/cleanup-scheduler');
  startCleanupScheduler();
  return startCleanupScheduler;
}

describe('startCleanupScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 10, 12, 0, 0));
  });

  it.each([
    ['succeeds', () => Promise.resolve()],
    ['fails', () => Promise.reject(new Error('boom'))],
  ])('runs at start and at each following 03:00 when a run %s', async (_name, outcome) => {
    run.mockImplementation(outcome);
    await start();
    expect(run).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(15 * HOUR - 1);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
    expect(new Date().getHours()).toBe(3);

    await vi.advanceTimersByTimeAsync(24 * HOUR - 1);
    expect(run).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('waits a whole day when a run ends exactly at 03:00', async () => {
    vi.setSystemTime(new Date(2026, 0, 10, 3, 0, 0));
    await start();

    await vi.advanceTimersByTimeAsync(24 * HOUR - 1);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('keeps one loop however often it is started', async () => {
    const again = await start();
    again();
    await vi.advanceTimersByTimeAsync(0);

    expect(run).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);
  });
});

it('does not keep the process alive', async () => {
  const timers = vi.spyOn(globalThis, 'setTimeout');
  await start();
  await vi.waitFor(() => expect(run).toHaveBeenCalled());
  await new Promise((resolve) => setImmediate(resolve));

  const index = timers.mock.calls.findIndex(([, delay]) => (delay ?? 0) > 60_000);
  const timer = timers.mock.results[index]!.value as NodeJS.Timeout;
  expect(timer.hasRef()).toBe(false);
  clearTimeout(timer);
});

describe('register', () => {
  async function register(runtime: string, nodeEnv: string) {
    vi.useFakeTimers();
    vi.stubEnv('NEXT_RUNTIME', runtime);
    vi.stubEnv('NODE_ENV', nodeEnv);
    vi.stubEnv('LOG_LEVEL', 'error');
    const lines = vi.spyOn(console, 'log').mockImplementation(() => {});
    await (await import('@/instrumentation')).register();
    return lines;
  }

  it('starts the cleanup in a production server and says so at any log level', async () => {
    // A startup run that never ends: register must not wait for it.
    run.mockReturnValue(new Promise<void>(() => {}));

    const lines = await register('nodejs', 'production');

    expect(run).toHaveBeenCalledTimes(1);
    expect(lines.mock.calls).toEqual([['{"route":"cron/cleanup","message":"cleanup scheduled"}']]);
  });

  it.each([
    ['nodejs', 'development'],
    ['nodejs', 'test'],
    ['edge', 'production'],
  ])('does nothing with runtime %s and NODE_ENV %s', async (runtime, nodeEnv) => {
    const lines = await register(runtime, nodeEnv);

    expect(run).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(lines).not.toHaveBeenCalled();
  });
});
