// The request schemas and `since` parsing, run by the handlers; and the response schemas, which only
// tests use. All object schemas are strict.
import { z } from 'zod';
import {
  CardSchema,
  GameEventSchema,
  LegalMoveSchema,
  RankingEntrySchema,
  SeatInfoSchema,
  SuitSchema,
} from '@/src/domain/schemas';
import type { PlayerUpdate } from '@/src/domain/types';
import { InvalidRequest } from '@/src/service/errors';
import { GAME_ID_PATTERN, MAX_COMMIT_VERSION } from '@/src/state/keys';
import { ERROR_CODES } from './errors';

const MAX_HUMAN_NAME = 40;
const MAX_MOVE_ID = 32;
const MAX_CLIENT_REQUEST_ID = 128;

/** `POST /api/games`. The service trims `humanName`; the bounds apply to the trimmed name. */
export const CreateGameBodySchema = z.strictObject({
  humanName: z.string().refine((name) => {
    const { length } = name.trim();
    return length >= 1 && length <= MAX_HUMAN_NAME;
  }),
  aiCount: z.int().min(1).max(5),
  length: z.enum(['full', 'short']).optional(),
});

/** `POST /api/games/{id}/moves`. */
export const SubmitMoveBodySchema = z.strictObject({
  version: z
    .int()
    .min(0)
    .max(MAX_COMMIT_VERSION - 1),
  moveId: z.string().min(1).max(MAX_MOVE_ID),
  clientRequestId: z.string().min(1).max(MAX_CLIENT_REQUEST_ID),
});

/** Parses a body, or throws `InvalidRequest` naming the field of the first issue. */
export function parseBody<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0]!;
  const field = issue.code === 'unrecognized_keys' ? issue.keys[0] : issue.path[0];
  throw new InvalidRequest(String(field));
}

const SINCE = /^(0|[1-9][0-9]{0,7})$/;

/** The `since` query parameter, or `undefined` without one. The service checks it against the tip. */
export function parseSince(url: URL): number | undefined {
  const values = url.searchParams.getAll('since');
  if (values.length === 0) return undefined;
  if (values.length > 1 || !SINCE.test(values[0]!)) throw new InvalidRequest('since');
  return Number(values[0]);
}

const count = z.int().min(0);
const ordinal = z.int().min(1);

const PlayerViewSchema = z.strictObject({
  gameId: z.string(),
  seat: count,
  seats: z.array(SeatInfoSchema),
  phase: z.enum(['positioning', 'game-over']),
  round: ordinal,
  rounds: ordinal,
  cardsPerPlayer: ordinal,
  pileCount: ordinal,
  maxPerPile: ordinal,
  dealer: count,
  toAct: count.nullable(),
  trump: SuitSchema,
  hand: z.array(CardSchema),
  piles: z.array(z.array(CardSchema)),
  pileCounts: z.array(z.array(count)),
  handCounts: z.array(count),
  placements: z.array(z.strictObject({ seat: count, pile: ordinal })),
  scores: z.array(count),
  finalRanking: z.array(RankingEntrySchema).optional(),
});

export const PlayerUpdateResponseSchema = z.strictObject({
  version: count,
  events: z.array(GameEventSchema),
  view: PlayerViewSchema,
  legalMoves: z.array(LegalMoveSchema),
});

/** `true` only when `A` and `B` are the same type, optional and extra properties included. */
type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;
/** An intersection as one object type. */
type Flat<T> = { [K in keyof T]: T[K] };

/** Fails to compile when the response schema and `PlayerUpdate` drift apart. */
export type ResponseSchemaChecks = [
  Assert<Same<z.infer<typeof PlayerViewSchema>, Flat<PlayerUpdate['view']>>>,
  Assert<
    Same<Omit<z.infer<typeof PlayerUpdateResponseSchema>, 'view'>, Flat<Omit<PlayerUpdate, 'view'>>>
  >,
];

/** The 201 body of `POST /api/games`. */
export const CreateGameResponseSchema = z.strictObject({
  gameId: z.string().regex(GAME_ID_PATTERN),
  seatToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  update: PlayerUpdateResponseSchema,
});

export const ErrorResponseSchema = z.strictObject({
  error: z.strictObject({ code: z.enum(ERROR_CODES), message: z.string().min(1) }),
  update: PlayerUpdateResponseSchema.optional(),
});
