// Runtime shape checks of the API's bodies (FR-520). They check what the UI reads directly: the
// containers and scalars of an update, not the content of each card or event. Extra fields pass.
import type { PlayerUpdate } from '@/src/domain/types';
import type { CreateGameBody } from './api-types';

type Fields = Record<string, unknown>;

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isArrayOf(value: unknown, item: (entry: unknown) => boolean): boolean {
  return Array.isArray(value) && value.every(item);
}

function isEvent(value: unknown): boolean {
  return isObject(value) && isString(value.type);
}

function isSeat(value: unknown): boolean {
  return isObject(value) && isString(value.name);
}

function isLegalMove(value: unknown): boolean {
  return isObject(value) && isString(value.id) && isString(value.card) && isNumber(value.pile);
}

function isRankingEntry(value: unknown): boolean {
  return isObject(value) && isNumber(value.seat) && isNumber(value.score) && isNumber(value.place);
}

function isView(view: unknown): boolean {
  if (!isObject(view)) return false;
  const numbers = [
    view.seat,
    view.round,
    view.rounds,
    view.cardsPerPlayer,
    view.pileCount,
    view.maxPerPile,
    view.dealer,
  ];
  if (!isString(view.gameId) || !numbers.every(isNumber)) return false;
  if (view.phase !== 'positioning' && view.phase !== 'game-over') return false;
  // A finished game must say how it ended; an unfinished one does not.
  if (view.phase === 'game-over' || view.finalRanking !== undefined) {
    if (!isArrayOf(view.finalRanking, isRankingEntry)) return false;
  }
  return (
    (view.toAct === null || isNumber(view.toAct)) &&
    isArrayOf(view.seats, isSeat) &&
    isString(view.trump) &&
    isArrayOf(view.hand, isString) &&
    isArrayOf(view.piles, Array.isArray) &&
    isArrayOf(view.pileCounts, Array.isArray) &&
    isArrayOf(view.handCounts, isNumber) &&
    isArrayOf(view.placements, isObject) &&
    isArrayOf(view.scores, isNumber)
  );
}

export function isPlayerUpdate(value: unknown): value is PlayerUpdate {
  return (
    isObject(value) &&
    isNumber(value.version) &&
    isArrayOf(value.events, isEvent) &&
    isView(value.view) &&
    isArrayOf(value.legalMoves, isLegalMove)
  );
}

export function isCreateBody(value: unknown): value is CreateGameBody {
  return (
    isObject(value) &&
    isString(value.gameId) &&
    value.gameId !== '' &&
    isString(value.seatToken) &&
    value.seatToken !== '' &&
    isPlayerUpdate(value.update)
  );
}
