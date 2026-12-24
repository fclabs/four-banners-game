// Purity fixtures. Each sample uses one forbidden name and is linted at a virtual path with the
// project ESLint config: the core folders must report it, other folders must not.
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const PURITY_RULES = ['no-restricted-globals', 'no-restricted-properties'];
const eslint = new ESLint({ cwd: fileURLToPath(new URL('../..', import.meta.url)) });

const samples: [name: string, code: string][] = [
  ['Date', 'export const x = Date.now();\n'],
  ['Math.random', 'export const x = Math.random();\n'],
  ['crypto', 'export const x = crypto.randomUUID();\n'],
  ['performance', 'export const x = performance.now();\n'],
  ['process', 'export const x = process.env;\n'],
  ['fetch', "export const x = fetch('https://example.com');\n"],
  ['setTimeout', 'export const x = setTimeout(() => 0, 0);\n'],
  ['setInterval', 'export const x = setInterval(() => 0, 0);\n'],
];

async function purityErrors(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  // A fixture that fails to parse would report no purity error; treat that as a test bug.
  expect(result.messages.filter((m) => m.fatal)).toEqual([]);
  return result.messages
    .filter((m) => PURITY_RULES.includes(m.ruleId ?? '') && m.severity === 2)
    .map((m) => m.message);
}

describe.each(samples)('purity rules: %s', (name, code) => {
  it.each(['src/domain/x.ts', 'src/engine/x.ts', 'src/players/x.ts'])(
    'is an error in %s',
    async (filePath) => {
      const errors = await purityErrors(filePath, code);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain(name);
    },
  );

  it('is not an error in src/service', async () => {
    expect(await purityErrors('src/service/x.ts', code)).toEqual([]);
  });
});
