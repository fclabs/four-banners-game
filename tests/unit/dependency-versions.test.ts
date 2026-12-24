import { describe, expect, it } from 'vitest';
import packageJson from '@/package.json';

describe('package.json', () => {
  it('pins every direct dependency to an exact version', () => {
    const versions = Object.entries({
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
    });

    expect(versions.length).toBeGreaterThan(0);
    expect(versions.filter(([, version]) => !/^\d+\.\d+\.\d+$/.test(version))).toEqual([]);
  });
});
