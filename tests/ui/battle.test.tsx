// The battle on the table: VC-609 to VC-612 and VC-614 (their jsdom parts).
import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { submitMove } from '@/app/_client/api';
import { GamePage } from '@/app/_client/game-page';
import { takeKeptUpdate } from '@/app/_client/kept-update';
import { writeSlot } from '@/app/_client/slot';
import type { GameEvent, PlayerUpdate } from '@/src/domain/types';
import { makeUpdate, seatsNamed, startGame } from './support/games';
import { inProcessApi } from './support/in-process-api';
import { renderWithDeps, useFakeClock } from './support/render';

let user: ReturnType<typeof useFakeClock>;

beforeEach(() => {
  user = useFakeClock();
  takeKeptUpdate('');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const table = () => screen.getByRole('table', { name: 'Mesa' });
/** Seat rows: Bruno, Carla, then the player, Ana. */
const rows = () => within(table()).getAllByRole('row').slice(1);
const cell = (row: number, pile: number) => within(rows()[row]!).getAllByRole('cell')[pile - 1]!;
const all = (selector: string) => Array.from(table().querySelectorAll(selector));
/** The marked elements, by accessible name, or by their card's for a pawn. */
const marked = (mark: 'entering' | 'flipping' | 'popping') =>
  all(`[data-${mark}]`).map((element) =>
    element.closest('[aria-label]')!.getAttribute('aria-label'),
  );
/** The piles whose banner is marked, and every marked cell as `row:pile`. */
const resolving = () => ({
  banners: all('th[data-resolving]').map((banner) => banner.textContent!.slice(0, 6)),
  cells: rows().flatMap((row, r) =>
    within(row)
      .getAllByRole('cell')
      .flatMap((td, p) => (td.hasAttribute('data-resolving') ? [`${r}:${p + 1}`] : [])),
  ),
});
const leads = () =>
  rows().flatMap((row, r) =>
    within(row)
      .getAllByRole('cell')
      .flatMap((td, p) => (within(td).queryByText('Sale') === null ? [] : [`${r}:${p + 1}`])),
  );
const column = (pile: number) => ({
  banners: [`Pila ${pile}`],
  cells: [0, 1, 2].map((row) => `${row}:${pile}`),
});
const none = { banners: [], cells: [] };
const bar = () => document.querySelector('aside [aria-hidden="true"]:empty');

const seats = seatsNamed('Ana', 'Bruno', 'Carla');
// The player places the round's last card; three piles are then resolved.
const before = makeUpdate({
  seats,
  round: 2,
  cardsPerPlayer: 4,
  pileCount: 3,
  hand: ['AS'],
  piles: [['QH'], ['3S', '4S'], []],
  pileCounts: [
    [1, 2, 0],
    [2, 1, 0],
    [1, 1, 1],
  ],
  handCounts: [1, 1, 1],
});
const placed = (seat: number, pile: number): GameEvent => ({
  type: 'card-placed',
  seat,
  pile,
  position: 1,
});
const pile = (
  number: number,
  leader: number,
  cards: PlayerUpdate['view']['hand'][],
  winners: number[],
): GameEvent[] => [
  { type: 'pile-revealed', pile: number, cards, leader, leadSuit: 'H', trump: null },
  ...winners.map((winner, index): GameEvent => {
    return { type: 'position-resolved', pile: number, position: index + 1, winner };
  }),
  { type: 'pile-completed', pile: number, points: [0, 0, 0], nextLeader: null },
];
const after: PlayerUpdate = {
  ...makeUpdate({ seats, round: 3, pileCount: 3, toAct: 0 }, 9),
  events: [
    placed(0, 3),
    placed(1, 3),
    ...pile(1, 1, [['QH'], ['KH', '5C'], ['3D']], [1, 1]),
    ...pile(2, 2, [['3S', '4S'], ['6S'], ['7S']], [2, 0]),
    ...pile(3, 0, [['AS'], ['9C'], ['8C']], [0]),
  ],
};

/** Loads `before` and plays the last card in pile 3. */
async function play() {
  writeSlot(localStorage, { gameId: 'g', seatToken: 'token', finished: false });
  const api = inProcessApi();
  api.failNext(
    {
      status: 200,
      body: { ...before, legalMoves: [{ id: 'place:AS:3', card: 'AS', pile: 3 }] },
    },
    { status: 200, body: after },
  );
  renderWithDeps(<GamePage gameId="g" />, { api });
  await screen.findByRole('table', { name: 'Mesa' });
  await user.click(screen.getByRole('button', { name: 'As de picas' }));
  await user.click(screen.getByRole('button', { name: /^Colocar acá/ }));
  await wait(0);
}

describe('VC-609 to VC-612: a replayed battle', () => {
  it('marks only the card just placed as entering (VC-611)', async () => {
    await play();
    expect(marked('entering')).toEqual(['1: As de picas']);
    expect(marked('flipping')).toEqual([]);
    expect(resolving()).toEqual(none);
    expect(bar()).toBeNull();

    // The rival's back is a new element on the next placement into its pile.
    await wait(600);
    expect(marked('entering')).toEqual(['Cartas boca abajo: 1']);
    expect(cell(0, 3).querySelector('[data-entering]')).not.toBeNull();
    expect(leads()).toEqual([]);
  });

  it('marks the resolving column, the leader, the flips and the pops of each pile', async () => {
    await play();
    await wait(600);
    await wait(600);

    // Pile 1, led by Bruno.
    expect(resolving()).toEqual(column(1));
    expect(leads()).toEqual(['0:1']);
    expect(marked('entering')).toEqual([]);
    expect(marked('flipping')).toEqual([
      '1: Rey de corazones, gana Bruno',
      '2: 5 de tréboles, gana Bruno',
      '1: 3 de diamantes',
    ]);
    expect(marked('popping')).toEqual([
      '1: Rey de corazones, gana Bruno',
      '2: 5 de tréboles, gana Bruno',
    ]);
    const first = bar();
    expect(first).not.toBeNull();

    // Pile 2, led by Carla: the player's own winning pawn pops, their cards do not flip.
    await wait(3_000);
    expect(resolving()).toEqual(column(2));
    expect(leads()).toEqual(['1:2']);
    expect(marked('flipping')).toEqual(['1: 6 de picas', '1: 7 de picas, gana Carla']);
    expect(marked('popping')).toEqual(['1: 7 de picas, gana Carla', '2: 4 de picas, gana Ana']);
    const second = bar();
    expect(second).not.toBeNull();
    expect(second).not.toBe(first);

    // Pile 3, led by the player.
    await wait(3_000);
    expect(resolving()).toEqual(column(3));
    expect(leads()).toEqual(['2:3']);
    expect(bar()).not.toBe(second);

    await wait(3_000);
    expect(resolving()).toEqual(none);
    expect(leads()).toEqual([]);
    expect(marked('flipping')).toEqual([]);
    expect(marked('popping')).toEqual([]);
    expect(bar()).toBeNull();
  });
});

describe('VC-614: a view shown without replay animates nothing', () => {
  const still = () => {
    expect(all('li, [role="img"]').length).toBeGreaterThan(0);
    expect(all('[data-entering], [data-flipping], [data-popping]')).toEqual([]);
  };

  it('after a load', async () => {
    const api = inProcessApi();
    const { gameId } = await startGame(api);
    renderWithDeps(<GamePage gameId={gameId} />, { api });
    await screen.findByRole('table', { name: 'Mesa' });

    still();
  });

  it('after a 409', async () => {
    const api = inProcessApi();
    const { gameId, seatToken, update } = await startGame(api);
    renderWithDeps(<GamePage gameId={gameId} />, { api });
    await screen.findByRole('table', { name: 'Mesa' });
    // The game advances elsewhere.
    const moved = await submitMove(
      { fetch: api.fetch, setTimeout, clearTimeout },
      gameId,
      seatToken,
      { version: update.version, moveId: update.legalMoves[0]!.id, clientRequestId: 'elsewhere' },
    );
    if (moved.kind !== 'ok') throw new Error(moved.kind);

    const hand = within(screen.getByRole('list', { name: 'Tu mano' })).getAllByRole('button');
    await user.click(hand[0]!);
    await user.click(screen.getAllByRole('button', { name: /^Colocar acá/ })[0]!);
    await wait(0);

    expect(screen.getByText('La partida avanzó. Elegí de nuevo.')).toBeTruthy();
    still();
  });
});
