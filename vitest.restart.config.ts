import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// `pnpm test:restart`: the tests in `tests/restart`, which kill and restart the built server, so
// `pnpm build` must have run. Keep `resolve` and `environment` in sync with `vitest.config.ts`.
export default defineConfig({
  resolve: {
    // Mirror tsconfig.json `paths`: `@/*` → project root.
    alias: { '@': path.dirname(fileURLToPath(import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['tests/restart/**/*.test.ts'],
    testTimeout: 120_000,
    hookTimeout: 30_000,
  },
});
