// Layer-boundary fixtures. Each row lints an inline source string at a virtual file path with the
// project ESLint config and asserts whether `layer-boundaries/imports` reports an error that
// names the import. Other rules (unused vars, Next) are ignored.
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const RULE_ID = 'layer-boundaries/imports';
const eslint = new ESLint({ cwd: fileURLToPath(new URL('../..', import.meta.url)) });

async function boundaryErrors(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  // A fixture that fails to parse would report no boundary error; treat that as a test bug.
  expect(result.messages.filter((m) => m.fatal)).toEqual([]);
  return result.messages
    .filter((m) => m.ruleId === RULE_ID && m.severity === 2)
    .map((m) => m.message);
}

type Row = [filePath: string, spec: string, code: string];

const value = (filePath: string, spec: string): Row => [
  filePath,
  spec,
  `import { y } from '${spec}';\nexport const x = y;\n`,
];
const type = (filePath: string, spec: string): Row => [
  filePath,
  spec,
  `import type { Y } from '${spec}';\nexport type X = Y;\n`,
];
const reexport = (filePath: string, spec: string): Row => [
  filePath,
  spec,
  `export { y } from '${spec}';\n`,
];
const exportAll = (filePath: string, spec: string): Row => [
  filePath,
  spec,
  `export * from '${spec}';\n`,
];

const forbidden: Row[] = [
  // Core layers (BR-001)
  value('src/engine/x.ts', '../players/y'),
  value('src/players/x.ts', '../engine/y'),
  value('src/domain/x.ts', '../engine/y'),
  value('src/engine/x.ts', 'node:crypto'),
  value('src/engine/x.ts', 'react'),
  value('src/engine/x.ts', '../../scripts/x'),
  value('src/engine/x.ts', '../config'),
  reexport('src/engine/x.ts', '../players/y'),
  exportAll('src/domain/x.ts', '../engine/y'),
  value('src/domain/x.ts', '@/src/config'),
  value('src/players/x.ts', '../x'),
  value('src/players/x.ts', '@/app/page'),
  value('src/domain/x.ts', '../../tests/unit/x'),
  value('src/engine/x.ts', '@/src'),
  type('src/engine/x.ts', '../storage/y'),
  // Outer layers (BR-002)
  value('src/engine/x.ts', '../service/y'),
  value('src/storage/x.ts', '../service/y'),
  value('src/service/x.ts', 'node:fs'),
  value('src/state/x.ts', '../engine/y'),
  value('src/state/x.ts', 'fs/promises'),
  value('app/page.tsx', 'node:fs'),
  value('src/x.ts', './service/y'),
  value('src/x.ts', 'node:fs'),
  // UI (BR-003)
  value('app/page.tsx', '@/src/domain/x'),
  type('app/page.tsx', '@/src/engine/x'),
  type('app/game/page.tsx', '../../src/config'),
  reexport('app/page.tsx', '@/src/domain/x'),
];

const allowed: Row[] = [
  // Core layers (BR-001)
  value('src/engine/x.ts', '../domain/x'),
  value('src/engine/x.ts', '@/src/domain/x'),
  value('src/players/x.ts', 'zod'),
  value('src/engine/x.ts', '@noble/hashes/sha2.js'),
  value('src/engine/a/x.ts', '../y'),
  // Outer layers (BR-002)
  value('src/storage/x.ts', 'node:fs/promises'),
  value('src/service/x.ts', '../engine/x'),
  value('src/state/x.ts', '../storage/x'),
  value('src/storage/x.ts', '../state/x'),
  value('src/x.ts', './engine/y'),
  value('app/api/games/route.ts', 'node:fs'),
  // UI (BR-003)
  type('app/page.tsx', '@/src/domain/x'),
  [
    'app/page.tsx',
    '@/src/domain/x',
    "import { type Y } from '@/src/domain/x';\nexport type X = Y;\n",
  ],
  ['app/page.tsx', '@/src/domain/x', "export type { Y } from '@/src/domain/x';\n"],
  value('app/api/games/route.ts', '@/src/domain/x'),
];

describe('layer boundaries (ESLint fixtures)', () => {
  it.each(forbidden)('rejects in %s: %s', async (filePath, spec, code) => {
    const errors = await boundaryErrors(filePath, code);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain(`'${spec}'`);
  });

  it.each(allowed)('accepts in %s: %s', async (filePath, _spec, code) => {
    expect(await boundaryErrors(filePath, code)).toEqual([]);
  });
});
