// The replay of a 201 and a 200: VC-502 (from an empty table), VC-515 (during a replay), VC-521,
// VC-522 (scores in the side panel) and VC-523 (at state level).
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamePage } from '@/app/_client/game-page';
import { gameReducer, initialGameState } from '@/app/_client/game-state';
import { keepUpdate, takeKeptUpdate } from '@/app/_client/kept-update';
import { NewGamePage } from '@/app/_client/new-game-page';
import { readSlot, writeSlot } from '@/app/_client/slot';
import type { GameEvent, PlayerUpdate } from '@/src/domain/types';
import { stubDialog } from './support/dialog';
import { makeUpdate, seatsNamed } from './support/games';
import { inProcessApi } from './support/in-process-api';
import { renderWithDeps, useFakeClock } from './support/render';
import { sheetRows } from './support/sheet';

let user: ReturnType<typeof useFakeClock>;
let dialog: ReturnType<typeof stubDialog>;

beforeEach(() => {
  user = useFakeClock();
  dialog = stubDialog();
  takeKeptUpdate('');
});

afterEach(() => {
  dialog.restore();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const status = () => screen.getByRole('status').textContent;
const hand = () =>
  within(screen.getByRole('list', { name: 'Tu mano' })).queryAllByRole<HTMLButtonElement>('button');
const allDisabled = () => hand().every((button) => button.disabled);
const places = () => screen.queryAllByRole('button', { name: /^Colocar acá/ });
/** Rows of the battlefield, without the pile headers: rivals first, the player last. */
const rows = () =>
  within(screen.getByRole('table', { name: 'Mesa' }))
    .getAllByRole('row')
    .slice(1);
const cell = (row: number, pile: number) => within(rows()[row]!).getAllByRole('cell')[pile - 1]!;
const cards = (row: number, pile: number) =>
  within(cell(row, pile))
    .queryAllByRole('listitem')
    .map((item) => item.getAttribute('aria-label'));
const handCounts = () =>
  rows().map((row) => within(row).getByRole('img', { name: /en mano/ }).ariaLabel);
const totals = () =>
  within(screen.getByRole('region', { name: 'Puntos' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const result = (pile: number) =>
  screen.queryByRole('region', { name: `Resultado de la pila ${pile}` });

const placed = (seat: number, pile: number, position = 1): GameEvent => ({
  type: 'card-placed',
  seat,
  pile,
  position,
});

/** Loads `before`, plays AS in `pile`, and answers with `after`. */
async function move(before: PlayerUpdate, pile: number, after: PlayerUpdate) {
  writeSlot(localStorage, { gameId: 'g', seatToken: 'token', finished: false });
  const api = inProcessApi();
  api.failNext(
    {
      status: 200,
      body: { ...before, legalMoves: [{ id: `place:AS:${pile}`, card: 'AS', pile }] },
    },
    { status: 200, body: after },
  );
  renderWithDeps(<GamePage gameId="g" />, { api });
  await screen.findByRole('table', { name: 'Mesa' });
  await user.click(screen.getByRole('button', { name: 'As de picas' }));
  await user.click(places()[0]!);
  await wait(0);
}

const three = seatsNamed('Ana', 'Bruno', 'Carla');

describe('VC-521: rivals place one by one', () => {
  const before = makeUpdate({ seats: three });
  const after: PlayerUpdate = {
    ...makeUpdate(
      {
        seats: three,
        hand: ['10H', '4C'],
        piles: [['AS'], []],
        pileCounts: [
          [1, 0],
          [1, 0],
          [0, 1],
        ],
        handCounts: [2, 2, 2],
      },
      4,
    ),
    events: [placed(0, 1), placed(1, 1), placed(2, 2)],
    legalMoves: [{ id: 'place:10H:2', card: '10H', pile: 2 }],
  };

  it('changes one placement per 600 ms and enables the hand after the last', async () => {
    await move(before, 1, after);
    const locked = () => {
      expect(allDisabled()).toBe(true);
      expect(places()).toEqual([]);
      expect(status()).toBe('Juegan los rivales…');
      expect(rows().every((row) => row.getAttribute('aria-current') === null)).toBe(true);
    };

    // The player's card is the one sent.
    expect(cards(2, 1)).toEqual(['1: As de picas']);
    expect(hand()).toHaveLength(2);
    expect(handCounts()[0]).toBe('Bruno, 3 cartas en mano');
    locked();

    await wait(599);
    expect(handCounts()[0]).toBe('Bruno, 3 cartas en mano');
    await wait(1);
    expect(handCounts()[0]).toBe('Bruno, 2 cartas en mano');
    expect(cell(0, 1).textContent).toBe('1\u00a0carta');
    expect(handCounts()[1]).toBe('Carla, 3 cartas en mano');
    locked();

    await wait(600);
    expect(handCounts()[1]).toBe('Carla, 2 cartas en mano');
    await wait(599);
    locked();
    await wait(1);

    expect(allDisabled()).toBe(false);
    expect(status()).toBe('Tu turno: elegí una carta');
    expect(rows()[2]!.getAttribute('aria-current')).toBe('true');
  });
});

describe('VC-522: the battle, pile by pile', () => {
  // Round 2, four cards, three piles: the player places the round's last card.
  const before = makeUpdate({
    round: 2,
    cardsPerPlayer: 4,
    pileCount: 3,
    hand: ['AS'],
    piles: [['QH'], ['3S', '4S'], []],
    pileCounts: [
      [1, 2, 0],
      [2, 1, 1],
    ],
    handCounts: [1, 0],
  });
  const reveal = (pile: number, mine: PlayerUpdate['view']['hand'], theirs: typeof mine) =>
    ({
      type: 'pile-revealed',
      pile,
      cards: [mine, theirs],
      leader: 1,
      leadSuit: 'H',
      trump: 'S',
    }) satisfies GameEvent;
  const won = (pile: number, position: number, winner: number | null): GameEvent => ({
    type: 'position-resolved',
    pile,
    position,
    winner,
  });
  const completed = (pile: number, points: number[]): GameEvent => ({
    type: 'pile-completed',
    pile,
    points,
    nextLeader: pile === 3 ? null : 1,
  });
  const after: PlayerUpdate = {
    ...makeUpdate(
      {
        round: 3,
        cardsPerPlayer: 5,
        pileCount: 3,
        dealer: 0,
        toAct: 0,
        hand: ['KC', '9D', '8D', '7D', '6D'],
        pileCounts: [
          [0, 0, 0],
          [1, 0, 0],
        ],
        handCounts: [5, 4],
        scores: [2, 2],
      },
      9,
    ),
    events: [
      placed(0, 3),
      reveal(1, ['QH'], ['KH', '5C']),
      won(1, 1, 1),
      won(1, 2, 1),
      completed(1, [0, 2]),
      reveal(2, ['3S', '4S'], ['6S']),
      won(2, 1, null),
      won(2, 2, 0),
      completed(2, [1, 0]),
      reveal(3, ['AS'], ['9C']),
      won(3, 1, 0),
      completed(3, [1, 0]),
      { type: 'round-completed', round: 2, points: [2, 2], totals: [2, 2] },
      {
        type: 'round-started',
        round: 3,
        dealer: 0,
        cardsPerPlayer: 5,
        pileCount: 3,
        maxPerPile: 2,
        trump: 'S',
      },
      placed(1, 1),
    ],
    legalMoves: [{ id: 'place:KC:1', card: 'KC', pile: 1 }],
  };
  const pawns = () => rows().flatMap((row) => within(row).queryAllByText(/, gana /));
  const winners = () =>
    [0, 1].flatMap((row) =>
      [1, 2, 3].flatMap((pile) => cards(row, pile).filter((name) => name!.includes(', gana '))),
    );

  it('holds each pile 3 s, marks only the winners and then deals the next round', async () => {
    await move(before, 3, after);
    // Left open: it follows the replay (`Planilla`).
    await user.click(screen.getByRole('button', { name: 'Planilla' }));
    await wait(600);
    const onlyTotals = (ana: string, bruno: string) => [['Total', ana, bruno]];
    expect(sheetRows()).toEqual(onlyTotals('0', '2'));

    // Pile 1: face up, with pawns on the winning cards only.
    expect(status()).toBe('Batalla: pila 1');
    expect(cards(0, 1)).toEqual([
      '1: Rey de corazones, gana Bruno',
      '2: 5 de tréboles, gana Bruno',
    ]);
    expect(cards(1, 1)).toEqual(['1: Reina de corazones']);
    expect(winners()).toHaveLength(2);
    expect(cell(0, 1).querySelectorAll('[data-seat="1"]')).toHaveLength(2);
    expect(cell(0, 2).textContent).toBe('1\u00a0carta');
    expect(totals()).toEqual(['Ana: 0 puntos', 'Bruno: 2 puntos']);
    expect(result(1)!.textContent).toContain('Sale: Bruno');
    expect(result(1)!.textContent).toContain('Palo de salida: corazones');
    expect(result(1)!.textContent).toContain('Bruno: 2 puntos');
    expect(result(1)!.textContent).not.toContain('Ana');
    expect(screen.queryByRole('button', { name: /saltar|seguir|continuar/i })).toBeNull();
    expect(allDisabled()).toBe(true);

    await wait(2_999);
    expect(status()).toBe('Batalla: pila 1');
    await wait(1);

    // Pile 2: nobody won position 1, and pile 1 stays face up.
    expect(status()).toBe('Batalla: pila 2');
    expect(cards(1, 2)).toEqual(['1: 3 de picas', '2: 4 de picas, gana Ana']);
    expect(cards(0, 2)).toEqual(['1: 6 de picas']);
    expect(cards(1, 1)).toEqual(['1: Reina de corazones']);
    expect(winners()).toHaveLength(3);
    expect(totals()).toEqual(['Ana: 1 punto', 'Bruno: 2 puntos']);
    expect(result(1)).toBeNull();
    expect(result(2)).not.toBeNull();

    await wait(3_000);
    expect(status()).toBe('Batalla: pila 3');
    expect(totals()).toEqual(['Ana: 2 puntos', 'Bruno: 2 puntos']);
    await wait(2_999);
    expect(status()).toBe('Batalla: pila 3');
    expect(sheetRows()).toEqual(onlyTotals('2', '2'));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ronda 2 de 10 · 4 cartas');
    await wait(1);

    // The summary stays until the button is pressed, however long that takes.
    expect(status()).toBe('Ronda terminada');
    expect(screen.getByRole('region', { name: 'Fin de la ronda 2' }).textContent).toContain(
      'Ana: +2 (total 2)',
    );
    await wait(60_000);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ronda 2 de 10 · 4 cartas');
    await user.click(screen.getByRole('button', { name: 'Siguiente ronda' }));

    // The new round, with the rival's first card.
    expect(sheetRows()).toEqual([
      ['2', '2', '2'],
      ['Total', '2', '2'],
    ]);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ronda 3 de 10 · 5 cartas');
    expect(hand()).toHaveLength(5);
    expect(within(rows()[1]!).getByText('Reparte')).toBeTruthy();
    expect(handCounts()).toEqual(['Bruno, 4 cartas en mano', 'Ana, 5 cartas en mano']);
    expect(pawns()).toEqual([]);
    expect(winners()).toEqual([]);
    expect(result(3)).toBeNull();
    expect(status()).toBe('Juegan los rivales…');
    expect(allDisabled()).toBe(true);

    await wait(600);
    expect(allDisabled()).toBe(false);
    expect(totals()).toEqual(['Ana: 2 puntos', 'Bruno: 2 puntos']);
  });

  it('records the round only after the last pile, and once (VC-523)', () => {
    let state = gameReducer(initialGameState, { type: 'adopt', update: before, source: 'load' });
    state = gameReducer(state, { type: 'adopt', update: after, source: 'move', card: 'AS' });
    const advance = () => (state = gameReducer(state, { type: 'replay-advance' }));

    // The holds of the card and of the three piles come before the round's points.
    for (let step = 0; step < 3; step += 1) {
      advance();
      expect(state.roundPoints).toEqual({});
    }
    advance();
    expect(state.roundPoints).toEqual({ 2: [2, 2] });
    expect(state.table!.summary).toEqual({ round: 2, points: [2, 2] });
    // Leaving the summary deals the next round and holds its first card.
    advance();

    // The same update again does not restart the replay.
    expect(gameReducer(state, { type: 'adopt', update: after, source: 'create' })).toBe(state);

    advance();
    expect(state.replay).toBeNull();

    // A 409 brings the round again.
    const again = gameReducer(state, {
      type: 'adopt',
      update: { ...after, version: 10 },
      source: 'conflict',
    });
    expect(again.roundPoints).toEqual({ 2: [2, 2] });
  });
});

describe('VC-502: a new game replays from an empty table', () => {
  it('shows each AI placement in turn, with no GET', async () => {
    const api = inProcessApi();
    const { navigated } = renderWithDeps(<NewGamePage />, { api });
    await user.type(screen.getByLabelText('Tu nombre'), 'Ana');
    await user.click(screen.getByRole('button', { name: 'Jugar' }));
    await waitFor(() => expect(navigated).toHaveLength(1));
    cleanup();

    const { gameId } = readSlot(localStorage)!;
    // Look at the handed-over update and leave it for the game page.
    const update = takeKeptUpdate(gameId)!;
    keepUpdate(gameId, update);
    renderWithDeps(<GamePage gameId={gameId} />, { api });
    await wait(0);
    // Every seat starts the round with 3 cards.
    const placedCards = () =>
      rows().reduce((sum, row) => {
        const label = within(row).getByRole('img', { name: /en mano/ }).ariaLabel!;
        return sum + 3 - Number(/(\d+) cartas/.exec(label)![1]);
      }, 0);

    const events = update.events.filter((event) => event.type === 'card-placed').length;
    for (let shown = 1; shown <= events; shown += 1) {
      expect(placedCards()).toBe(shown);
      expect(allDisabled()).toBe(true);
      await wait(600);
    }
    expect(placedCards()).toBe(events);
    expect(allDisabled()).toBe(false);
    expect(api.calls.map(({ method }) => method)).toEqual(['POST']);
  });

  it('starts with every seat empty and at 0 points', async () => {
    const update: PlayerUpdate = {
      ...makeUpdate({
        seats: three,
        pileCounts: [
          [0, 0],
          [1, 0],
          [0, 1],
        ],
        handCounts: [3, 2, 2],
      }),
      events: [
        { type: 'game-started', gameId: 'g', seats: three, roundSizes: [3, 4] },
        {
          type: 'round-started',
          round: 1,
          dealer: 0,
          cardsPerPlayer: 3,
          pileCount: 2,
          maxPerPile: 2,
          trump: 'S',
        },
        placed(1, 1),
        placed(2, 2),
      ],
    };
    const state = gameReducer(initialGameState, { type: 'adopt', update, source: 'create' });

    expect(state.table!.scores).toEqual([0, 0, 0]);
    expect(state.table!.seats.map(({ handCount }) => handCount)).toEqual([3, 2, 3]);
    expect(state.table!.seats.map(({ cells }) => cells.map(({ count }) => count))).toEqual([
      [0, 0],
      [1, 0],
      [0, 0],
    ]);
    expect(state.table!.hand).toEqual(update.view.hand);
  });
});
