// VC-517: request ids with and without `crypto.randomUUID`.
import { describe, expect, it } from 'vitest';
import { newRequestId } from '@/app/_client/ids';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('VC-517: clientRequestId', () => {
  it('uses randomUUID when there is one', () => {
    const source = { randomUUID: () => 'the-uuid', getRandomValues: () => undefined };

    expect(newRequestId(source)).toBe('the-uuid');
  });

  it('builds a v4 UUID from getRandomValues without randomUUID', () => {
    const source = { getRandomValues: crypto.getRandomValues.bind(crypto) };

    const ids = Array.from({ length: 50 }, () => newRequestId(source));

    for (const id of ids) expect(id).toMatch(UUID_V4);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each([0x00, 0xff])('sets version and variant over bytes of %i', (byte) => {
    const source = { getRandomValues: (array: Uint8Array) => array.fill(byte) };

    expect(newRequestId(source)).toMatch(UUID_V4);
  });

  it('defaults to the global crypto', () => {
    expect(newRequestId()).toMatch(UUID_V4);
  });
});
