// ESLint flat config. Run via `pnpm lint` (`eslint . --max-warnings 0 && prettier --check .`).
//
// Block order matters: later blocks override earlier ones for the files they match.
//   1. Global ignores
//   2. Base JS rules (all linted files)
//   3. TypeScript rules (**/*.{ts,tsx,mts,cts})
//   4. Next.js rules (app/**)
//   5. Layer boundaries (src/**, app/** except app/api/**): local rule.
//   6. Core purity (src/{domain,engine,players}/**): no clock, ambient randomness or I/O globals.
//   7. eslint-config-prettier — must stay last so it turns off any stylistic rule above.
import js from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import prettierConfig from 'eslint-config-prettier/flat';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import layerBoundaries from './tools/eslint-rules/layer-boundaries.mjs';

const TS_FILES = ['**/*.{ts,tsx,mts,cts}'];
const SOURCE_EXT = '{ts,tsx,mts,cts,js,jsx,mjs,cjs}';

// The only packages the core (domain, engine, players) may import, subpaths included.
const CORE_EXTERNALS = ['zod', '@noble/hashes'];

// Layer import matrix; change the boundaries here. A layer may always import its own folder.
// `layers`: other layers it may import. `externals`: marks a core layer, which may import only
// these packages and no internal path outside `layers`. The other layers are restricted only in
// which layers (and `io` modules) they import.
const LAYER_BOUNDARIES = {
  srcDir: 'src',
  layers: {
    domain: { layers: [], externals: CORE_EXTERNALS },
    engine: { layers: ['domain'], externals: CORE_EXTERNALS },
    players: { layers: ['domain'], externals: CORE_EXTERNALS },
    state: { layers: ['storage', 'domain'] },
    storage: { layers: ['domain', 'engine', 'players', 'state'] },
    service: { layers: ['domain', 'engine', 'players', 'state', 'storage'] },
  },
  // Files in src/ outside every layer may import any layer except these.
  unimportable: ['service'],
  // Filesystem modules, subpaths included: only storage, within src/ and the UI.
  io: { modules: ['fs', 'node:fs'], allowedIn: ['storage'] },
  // UI (app/** except app/api/**): type-only imports from src/, and only from these layers.
  ui: { dir: 'app', exclude: ['app/api'], typeOnlyFrom: ['domain'] },
};

// Globals the core may not use: the same seed and moves must always give the same game. Access
// through `globalThis.` is not reported.
const IMPURE_GLOBALS = [
  'Date',
  'crypto',
  'performance',
  'process',
  'fetch',
  'setTimeout',
  'setInterval',
];
const PURITY_MESSAGE = 'The core must be pure: the same seed and moves must give the same game.';

export default defineConfig(
  // 1. Global ignores (generated output and dependencies).
  globalIgnores(['.next/', 'node_modules/', 'coverage/', 'next-env.d.ts']),

  // 2. Base JS rules.
  js.configs.recommended,

  // 3. TypeScript recommended rules (syntax-only; no type-aware linting).
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: TS_FILES })),

  // 4. Next.js rules for the App Router.
  {
    ...nextPlugin.configs['core-web-vitals'],
    files: ['app/**/*.{ts,tsx}'],
  },

  // 5. Layer boundaries. One block; the rule picks the policy from the file's path.
  {
    files: [`src/**/*.${SOURCE_EXT}`, `app/**/*.${SOURCE_EXT}`],
    ignores: ['app/api/**'],
    plugins: { 'layer-boundaries': layerBoundaries },
    rules: { 'layer-boundaries/imports': ['error', LAYER_BOUNDARIES] },
  },

  // 6. Core purity.
  {
    files: [`src/{domain,engine,players}/**/*.${SOURCE_EXT}`],
    rules: {
      'no-restricted-globals': [
        'error',
        ...IMPURE_GLOBALS.map((name) => ({ name, message: PURITY_MESSAGE })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: PURITY_MESSAGE },
      ],
    },
  },

  // 7. Disable stylistic rules that conflict with Prettier. Keep last.
  prettierConfig,
);
