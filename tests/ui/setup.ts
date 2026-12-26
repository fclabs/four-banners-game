// Setup of the `ui` Vitest project: unmount rendered trees and empty `localStorage` after every
// test. Testing Library cleans up by itself only with Vitest globals, which are off here.
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  // Some test files run in the Node environment, which has no storage.
  globalThis.localStorage?.clear();
});
