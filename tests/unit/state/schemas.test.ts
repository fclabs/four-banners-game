import { describe, expect, it } from 'vitest';
import {
  GameEventSchema,
  GameStateSchema,
  LegalMoveSchema,
  RevealedPileSchema,
} from '@/src/domain/schemas';
import { legalMoves } from '@/src/engine';
import { extendHistory } from '@/src/players/history';
import { CommitSchema, GameMetaSchema } from '@/src/state/schemas';
import { playRandomGame } from '@/tests/support/random-game';
import { initialBody, meta, nextBody, TOKEN_HASH } from './fixtures';

describe('domain schemas', () => {
  it.each([2, 3, 4, 5, 6])('accept everything a %i-player game produces, unchanged', (players) => {
    for (const { state, events, move } of playRandomGame(players, `schemas-${players}`)) {
      expect(GameStateSchema.parse(state)).toEqual(state);
      for (const event of events) expect(GameEventSchema.parse(event)).toEqual(event);
      for (const pile of extendHistory([], events)) {
        expect(RevealedPileSchema.parse(pile)).toEqual(pile);
      }
      if (move !== null && state.phase !== 'game-over') {
        for (const legal of legalMoves(state, (move.seat + 1) % players)) {
          expect(LegalMoveSchema.parse(legal)).toEqual(legal);
        }
      }
    }
  });

  it('reject unknown keys, unknown cards and unknown event types', () => {
    const { state } = initialBody();
    expect(GameStateSchema.safeParse({ ...state, extra: 1 }).success).toBe(false);
    expect(GameStateSchema.safeParse({ ...state, hands: [['2S'], []] }).success).toBe(false);
    expect(GameEventSchema.safeParse({ type: 'card-played' }).success).toBe(false);
    const placed = { type: 'card-placed', seat: 0, pile: 1, position: 1, card: '3S' };
    expect(GameEventSchema.safeParse(placed).success).toBe(false);
  });
});

describe('GameMetaSchema', () => {
  it('accepts a hash for the human seat and null for the AI seat', () => {
    expect(GameMetaSchema.safeParse(meta()).success).toBe(true);
  });

  it.each([
    ['a missing entry', [TOKEN_HASH]],
    ['a hash for an AI', [TOKEN_HASH, TOKEN_HASH]],
    ['no hash for the human', [null, null]],
    ['a raw token', ['not-a-hash', null]],
  ])('rejects %s', (_, seatTokenHashes) => {
    expect(GameMetaSchema.safeParse({ ...meta(), seatTokenHashes }).success).toBe(false);
  });

  it('rejects another schema version and a loose timestamp', () => {
    expect(GameMetaSchema.safeParse({ ...meta(), schemaVersion: 2 }).success).toBe(false);
    expect(GameMetaSchema.safeParse({ ...meta(), createdAt: '2026-12-25' }).success).toBe(false);
  });
});

describe('CommitSchema', () => {
  const initial = { schemaVersion: 1, ...initialBody() };

  it('wants a clientRequestId at every version but 0', () => {
    expect(CommitSchema.safeParse(initial).success).toBe(true);
    expect(CommitSchema.safeParse({ ...initial, clientRequestId: 'a' }).success).toBe(false);
    const next = { schemaVersion: 1, ...nextBody(initialBody()) };
    expect(CommitSchema.safeParse(next).success).toBe(true);
    expect(CommitSchema.safeParse({ ...next, clientRequestId: null }).success).toBe(false);
    expect(CommitSchema.safeParse({ ...next, clientRequestId: 'a'.repeat(129) }).success).toBe(
      false,
    );
  });
});
