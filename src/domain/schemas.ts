// Strict Zod schemas of the domain data that is persisted or exchanged: unknown keys are rejected at
// every level. The types stay in `types.ts`; the checks at the end keep the two identical.
import { z } from 'zod';
import { DECK, SUITS } from './cards';
import type {
  Card,
  GameEvent,
  GameState,
  LegalMove,
  RankingEntry,
  RevealedPile,
  SeatInfo,
  Suit,
} from './types';

/** A seat index, a count or a score. */
const count = z.int().min(0);
/** A round, a pile, a position or a place: numbered from 1. */
const ordinal = z.int().min(1);

export const CardSchema = z.enum(DECK);
export const SuitSchema = z.enum(SUITS);

export const SeatInfoSchema = z.strictObject({
  name: z.string(),
  kind: z.enum(['human', 'ai']),
  strategy: z.string().nullable(),
});

export const LegalMoveSchema = z.strictObject({
  id: z.string(),
  card: CardSchema,
  pile: ordinal,
});

export const RankingEntrySchema = z.strictObject({
  seat: count,
  score: count,
  place: ordinal,
});

export const GameStateSchema = z.strictObject({
  gameId: z.string(),
  seed: z.string(),
  seats: z.array(SeatInfoSchema),
  roundSizes: z.array(ordinal),
  phase: z.enum(['positioning', 'game-over']),
  round: ordinal,
  dealer: count,
  trump: SuitSchema,
  hands: z.array(z.array(CardSchema)),
  piles: z.array(z.array(z.array(CardSchema))),
  placements: z.array(z.strictObject({ seat: count, pile: ordinal })),
  scores: z.array(count),
});

export const GameEventSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('game-started'),
    gameId: z.string(),
    seats: z.array(SeatInfoSchema),
    roundSizes: z.array(ordinal),
  }),
  z.strictObject({
    type: z.literal('round-started'),
    round: ordinal,
    dealer: count,
    cardsPerPlayer: ordinal,
    pileCount: ordinal,
    maxPerPile: ordinal,
    trump: SuitSchema,
  }),
  z.strictObject({
    type: z.literal('card-placed'),
    seat: count,
    pile: ordinal,
    position: ordinal,
  }),
  z.strictObject({
    type: z.literal('pile-revealed'),
    pile: ordinal,
    cards: z.array(z.array(CardSchema)),
    leader: count,
    leadSuit: SuitSchema,
    trump: SuitSchema,
  }),
  z.strictObject({
    type: z.literal('position-resolved'),
    pile: ordinal,
    position: ordinal,
    winner: count.nullable(),
  }),
  z.strictObject({
    type: z.literal('pile-completed'),
    pile: ordinal,
    points: z.array(count),
    nextLeader: count.nullable(),
  }),
  z.strictObject({
    type: z.literal('round-completed'),
    round: ordinal,
    points: z.array(count),
    totals: z.array(count),
  }),
  z.strictObject({
    type: z.literal('game-over'),
    ranking: z.array(RankingEntrySchema),
  }),
]);

export const RevealedPileSchema = z.strictObject({
  round: ordinal,
  pile: ordinal,
  trump: SuitSchema,
  leader: count,
  leadSuit: SuitSchema,
  cards: z.array(z.array(CardSchema)),
});

/** `true` only when `A` and `B` are the same type, optional and extra properties included. */
type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;

/** Fails to compile when a schema and its domain type drift apart. */
export type SchemaChecks = [
  Assert<Same<z.infer<typeof CardSchema>, Card>>,
  Assert<Same<z.infer<typeof SuitSchema>, Suit>>,
  Assert<Same<z.infer<typeof SeatInfoSchema>, SeatInfo>>,
  Assert<Same<z.infer<typeof LegalMoveSchema>, LegalMove>>,
  Assert<Same<z.infer<typeof RankingEntrySchema>, RankingEntry>>,
  Assert<Same<z.infer<typeof GameStateSchema>, GameState>>,
  Assert<Same<z.infer<typeof GameEventSchema>, GameEvent>>,
  Assert<Same<z.infer<typeof RevealedPileSchema>, RevealedPile>>,
];
