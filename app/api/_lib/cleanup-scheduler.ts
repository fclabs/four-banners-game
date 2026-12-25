// Runs the retention cleanup inside the server process: once at start, then daily.
import { runScheduledCleanup } from './cleanup';

/** Hour of the day, server local time, of the daily run. */
const CLEANUP_HOUR = 3;

/** Milliseconds from `now` to the next `CLEANUP_HOUR`:00 local time, always above 0. */
function msUntilNextRun(now: Date): number {
  const next = new Date(now);
  next.setHours(CLEANUP_HOUR, 0, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}

let started = false;

/**
 * Starts the loop, once per process: later calls do nothing. The next run is scheduled when one
 * ends, however it ends. The timer does not keep the process alive.
 */
export function startCleanupScheduler(): void {
  if (started) return;
  started = true;
  const schedule = (): void => {
    setTimeout(cycle, msUntilNextRun(new Date())).unref();
  };
  const cycle = (): void => {
    void runScheduledCleanup().then(schedule, schedule);
  };
  cycle();
}
