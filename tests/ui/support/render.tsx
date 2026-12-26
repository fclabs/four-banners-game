// Renders a component with fake client deps over the in-process API, and fake timers that work with
// Testing Library and user-event.
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { type ClientDeps, ClientDepsProvider } from '@/app/_client/deps';
import { browserStorage } from '@/app/_client/slot';
import { inProcessApi, type InProcessApi } from './in-process-api';

/** Call before rendering; undo with `vi.useRealTimers()` and `vi.unstubAllGlobals()`. */
export function useFakeClock() {
  vi.useFakeTimers();
  // Testing Library advances fake timers only when it finds a `jest` global.
  vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) });
  return userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
}

export interface RenderOptions {
  api?: InProcessApi;
  storage?: ClientDeps['storage'];
}

export function renderWithDeps(ui: ReactNode, options: RenderOptions = {}) {
  const api = options.api ?? inProcessApi();
  const navigated: string[] = [];
  const deps: ClientDeps = {
    fetch: api.fetch,
    setTimeout: (handler, ms) => setTimeout(handler, ms),
    clearTimeout: (id) => clearTimeout(id),
    storage: options.storage ?? browserStorage,
    navigate: (path) => void navigated.push(path),
  };
  const view = render(<ClientDepsProvider value={deps}>{ui}</ClientDepsProvider>);
  return { ...view, api, navigated };
}
