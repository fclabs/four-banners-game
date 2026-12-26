// The one remembered game of this browser. No function here throws (FR-532).

export interface Slot {
  gameId: string;
  seatToken: string;
  finished: boolean;
}

export const SLOT_KEY = 'four-banners:game';

/** `localStorage`, or `null` where there is none or reading the property itself throws. */
export function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The stored slot, or `null` when it is missing, unreadable or of the wrong shape. */
export function readSlot(storage: Pick<Storage, 'getItem'> | null): Slot | null {
  try {
    const value: unknown = JSON.parse(storage?.getItem(SLOT_KEY) ?? 'null');
    if (typeof value !== 'object' || value === null) return null;
    const { gameId, seatToken, finished } = value as Record<string, unknown>;
    if (
      typeof gameId !== 'string' ||
      typeof seatToken !== 'string' ||
      typeof finished !== 'boolean'
    ) {
      return null;
    }
    return { gameId, seatToken, finished };
  } catch {
    return null;
  }
}

/** Stores `slot`, replacing any other; `false` when it could not be stored. */
export function writeSlot(storage: Pick<Storage, 'setItem'> | null, slot: Slot): boolean {
  try {
    if (storage === null) return false;
    storage.setItem(SLOT_KEY, JSON.stringify(slot));
    return true;
  } catch {
    return false;
  }
}

/** Marks the slot finished, only if it is the one of `gameId`. */
export function finishSlot(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  gameId: string,
): void {
  const slot = readSlot(storage);
  if (slot?.gameId === gameId) writeSlot(storage, { ...slot, finished: true });
}

/** Removes the slot only if it is the one of `gameId`: another game's slot is kept (FR-508). */
export function removeSlot(
  storage: Pick<Storage, 'getItem' | 'removeItem'> | null,
  gameId: string,
): void {
  if (readSlot(storage)?.gameId !== gameId) return;
  try {
    storage?.removeItem(SLOT_KEY);
  } catch {
    // The slot stays; the next request for it answers the same way.
  }
}
