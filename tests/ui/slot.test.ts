// VC-529 (the slot module): storage that is missing, throws or holds something else.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserStorage, readSlot, removeSlot, SLOT_KEY, writeSlot } from '@/app/_client/slot';

const SLOT = { gameId: 'abc', seatToken: 'token', finished: false };

function fail(): never {
  throw new DOMException('denied', 'SecurityError');
}

const holding = (raw: string | null) => ({ getItem: () => raw });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the slot', () => {
  it('is written under its key, read back and removed', () => {
    expect(writeSlot(localStorage, SLOT)).toBe(true);
    expect(SLOT_KEY).toBe('four-banners:game');
    expect(JSON.parse(localStorage.getItem('four-banners:game')!)).toEqual(SLOT);
    expect(readSlot(localStorage)).toEqual(SLOT);

    removeSlot(localStorage, SLOT.gameId);

    expect(readSlot(localStorage)).toBeNull();
  });

  it('is not removed for another game', () => {
    writeSlot(localStorage, SLOT);

    removeSlot(localStorage, 'another');

    expect(readSlot(localStorage)).toEqual(SLOT);
  });

  it.each([
    null,
    '',
    '{',
    'null',
    '7',
    '[]',
    '{"gameId":1}',
    '{"gameId":"a","seatToken":"t"}',
    '{"gameId":"a","seatToken":2,"finished":false}',
    '{"gameId":"a","seatToken":"t","finished":"no"}',
  ])('counts %s as no slot', (raw) => {
    expect(readSlot(holding(raw))).toBeNull();
  });
});

describe('VC-529: failing storage', () => {
  it('counts a throwing read as no slot', () => {
    expect(readSlot({ getItem: fail })).toBeNull();
  });

  it('reports a throwing write', () => {
    expect(writeSlot({ setItem: fail }, SLOT)).toBe(false);
  });

  it('survives a throwing remove and a throwing read before it', () => {
    const getItem = () => JSON.stringify(SLOT);

    expect(() => removeSlot({ getItem, removeItem: fail }, SLOT.gameId)).not.toThrow();
    expect(() => removeSlot({ getItem: fail, removeItem: fail }, SLOT.gameId)).not.toThrow();
  });

  it('survives missing storage', () => {
    expect(readSlot(null)).toBeNull();
    expect(writeSlot(null, SLOT)).toBe(false);
    expect(() => removeSlot(null, SLOT.gameId)).not.toThrow();
  });

  it('gets no storage when the browser refuses access to it', () => {
    expect(browserStorage()).toBe(localStorage);

    vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(fail);

    expect(browserStorage()).toBeNull();
  });
});
