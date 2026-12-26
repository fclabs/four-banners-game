// @vitest-environment node
// VC-531 (static part): the UI does not import the HTTP layer, and the dependencies are those of
// NFR-504.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import packageJson from '@/package.json';

const ROOT = path.resolve(__dirname, '../..');
const API_DIR = path.join(ROOT, 'app/api');

const isInApi = (file: string) => file === API_DIR || file.startsWith(`${API_DIR}${path.sep}`);

/** The specifiers of `source` that lead into `app/api`: static, type-only and dynamic imports. */
function apiImports(file: string, source: string): string[] {
  return ts
    .preProcessFile(source, true, true)
    .importedFiles.map(({ fileName }) => fileName)
    .filter((specifier) => {
      if (specifier.startsWith('@/')) return isInApi(path.join(ROOT, specifier.slice(2)));
      return specifier.startsWith('.') && isInApi(path.resolve(path.dirname(file), specifier));
    });
}

const uiFiles = readdirSync(path.join(ROOT, 'app'), { recursive: true, encoding: 'utf8' })
  .map((name) => path.join(ROOT, 'app', name))
  .filter((file) => /\.(ts|tsx|js|jsx|mjs)$/.test(file) && !isInApi(file));

describe('VC-531: the UI and app/api', () => {
  it('finds such an import however it is written', () => {
    const source = [
      "import { a } from '@/app/api/_lib/errors';",
      "import type { B } from '../api/_lib/errors';",
      "export * from '../api/games/route';",
      "const c = await import('@/app/api/_lib/log');",
      "import { d } from './api';",
    ].join('\n');

    expect(apiImports(path.join(ROOT, 'app/_client/x.ts'), source)).toHaveLength(4);
  });

  it('has no file under app/, outside app/api/, that imports from app/api/', () => {
    expect(uiFiles.length).toBeGreaterThan(5);

    const offenders = uiFiles.flatMap((file) =>
      apiImports(file, readFileSync(file, 'utf8')).map(
        (specifier) => `${path.relative(ROOT, file)} → ${specifier}`,
      ),
    );

    expect(offenders).toEqual([]);
  });
});

describe('NFR-504: dependencies', () => {
  it('has the same runtime dependencies', () => {
    expect(packageJson.dependencies).toEqual({
      '@noble/hashes': '2.4.0',
      next: '16.4.6',
      react: '19.3.1',
      'react-dom': '19.3.1',
      zod: '4.6.7',
    });
  });

  it('has the UI test tools as development dependencies', () => {
    expect(packageJson.devDependencies).toMatchObject({
      '@testing-library/dom': '10.4.2',
      '@testing-library/react': '16.3.3',
      '@testing-library/user-event': '14.6.13',
      jsdom: '31.0.1',
    });
  });
});
