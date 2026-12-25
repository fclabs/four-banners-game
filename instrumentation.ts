// Next.js startup hook: a production server deletes old games itself, with no external caller.
export async function register(): Promise<void> {
  // Imported inside the condition so that no other runtime bundles the Node.js code.
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
    const { CLEANUP_ROUTE } = await import('@/app/api/_lib/cleanup');
    const { startCleanupScheduler } = await import('@/app/api/_lib/cleanup-scheduler');
    const { consoleLog } = await import('@/app/api/_lib/log');
    // The first run is not awaited: the server takes no request until this function returns.
    startCleanupScheduler();
    // Written whatever `LOG_LEVEL` is.
    consoleLog('info', { route: CLEANUP_ROUTE, message: 'cleanup scheduled' });
  }
}
