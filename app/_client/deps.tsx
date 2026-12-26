'use client';

// What the client components take from the outside world, so tests can fake it.
import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import type { ApiDeps } from './api';
import { browserStorage } from './slot';

export interface ClientDeps extends ApiDeps {
  /** `localStorage`, or `null`. Call it only in effects and handlers (FR-532). */
  storage: () => Storage | null;
  navigate: (path: string) => void;
}

const ClientDepsContext = createContext<ClientDeps | null>(null);

/** Test seam: provides fake deps to the tree. */
export const ClientDepsProvider = ClientDepsContext.Provider;

function BrowserDeps({ children }: { children: ReactNode }) {
  const router = useRouter();
  const deps = useMemo<ClientDeps>(
    () => ({
      // Wrappers, not the bare functions: those throw "Illegal invocation" on another `this`.
      fetch: (url, init) => window.fetch(url, init),
      setTimeout: (handler, ms) => window.setTimeout(handler, ms),
      clearTimeout: (id) => window.clearTimeout(id),
      storage: browserStorage,
      navigate: (path) => router.push(path),
    }),
    [router],
  );
  return <ClientDepsContext.Provider value={deps}>{children}</ClientDepsContext.Provider>;
}

/** Keeps the injected deps when a provider exists; otherwise provides the browser's. */
export function WithClientDeps({ children }: { children: ReactNode }) {
  const injected = useContext(ClientDepsContext);
  return injected === null ? <BrowserDeps>{children}</BrowserDeps> : children;
}

export function useClientDeps(): ClientDeps {
  const deps = useContext(ClientDepsContext);
  if (deps === null) throw new Error('ClientDeps missing: wrap the tree in <WithClientDeps>');
  return deps;
}
