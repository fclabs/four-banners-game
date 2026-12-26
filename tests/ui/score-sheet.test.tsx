// The score sheet and the game over screen: VC-507, VC-518 and VC-523 (in `Planilla`), VC-525,
// VC-527 and VC-529 (game over).
import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamePage } from '@/app/_client/game-page';
import { takeKeptUpdate } from '@/app/_client/kept-update';
import { readSlot, SLOT_KEY, writeSlot } from '@/app/_client/slot';
import type { GameEvent, PlayerUpdate, RankingEntry } from '@/src/domain/types';
import { stubDialog } from './support/dialog';
import { makeUpdate, seatsNamed, startGame } from './support/games';
import { inProcessApi } from './support/in-process-api';
import { renderWithDeps, useFakeClock } from './support/render';
import { rankingRows, sheetRows } from './support/sheet';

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

const slot = { gameId: 'g', seatToken: 'token', finished: false };
const table = () => screen.findByRole('table', { name: 'Mesa' });
const sheetButton = () => screen.getByRole('button', { name: 'Planilla' });
const openSheet = () => user.click(sheetButton());

const roundDone = (round: number, points: number[], totals: number[]): GameEvent => ({
  type: 'round-completed',
  round,
  points,
  totals,
});

/** Loads `update` as game `g`. */
async function load(update: PlayerUpdate) {
  writeSlot(localStorage, slot);
  const api = inProcessApi();
  api.failNext({ status: 200, body: update });
  renderWithDeps(<GamePage gameId="g" />, { api });
  await act(() => vi.advanceTimersByTimeAsync(0));
  return api;
}

describe('VC-525: Planilla', () => {
  it('has only a totals row of zeros before any round ends', async () => {
    await load(makeUpdate({ seats: seatsNamed('Ana', 'Bruno', 'Carla') }));
    await openSheet();

    expect(screen.getByRole('dialog', { name: 'Planilla' })).toBeTruthy();
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(
      expect.arrayContaining(['Ronda', 'Ana', 'Bruno', 'Carla']),
    );
    expect(sheetRows()).toEqual([['Total', '0', '0', '0']]);
  });

  it('closes on Cerrar and on Escape, and returns the focus to the button', async () => {
    await load(makeUpdate());

    await openSheet();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(sheetButton());

    await openSheet();
    screen.getByRole('button', { name: 'Cerrar' }).focus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(sheetButton());
  });

  it('lists two rounds that sum to the totals (VC-507)', async () => {
    const api = inProcessApi();
    const { gameId, update } = await startGame(api, 2);

    renderWithDeps(<GamePage gameId={gameId} />, { api });
    await table();
    await openSheet();

    const rows = sheetRows();
    expect(rows.map(([first]) => first)).toEqual(['1', '2', 'Total']);
    const sums = update.view.scores.map((_, seat) =>
      String(Number(rows[0]![seat + 1]) + Number(rows[1]![seat + 1])),
    );
    expect(rows[2]!.slice(1)).toEqual(sums);
    expect(sums).toEqual(update.view.scores.map(String));
  });
});

describe('VC-518 and VC-523: rounds of a 409 in Planilla', () => {
  const playable = (update: PlayerUpdate): PlayerUpdate => ({
    ...update,
    legalMoves: [{ id: 'place:AS:1', card: 'AS', pile: 1 }],
  });
  const conflicting: PlayerUpdate = {
    ...makeUpdate({ round: 2, scores: [2, 1] }, 5),
    events: [roundDone(1, [2, 1], [2, 1])],
  };

  async function conflict(loaded: PlayerUpdate) {
    const api = await load(playable(loaded));
    api.failNext({ status: 409, body: { update: conflicting } });
    await user.click(screen.getByRole('button', { name: 'As de picas' }));
    await user.click(screen.getByRole('button', { name: /^Colocar acá/ }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(screen.getByText('La partida avanzó. Elegí de nuevo.')).toBeTruthy();
    await openSheet();
  }

  const expected = [
    ['1', '2', '1'],
    ['Total', '2', '1'],
  ];

  it('lists the round its events complete', async () => {
    await conflict(makeUpdate());
    expect(sheetRows()).toEqual(expected);
  });

  it('keeps one row for a round already recorded at the load', async () => {
    await conflict({ ...conflicting, version: 4 });
    expect(sheetRows()).toEqual(expected);
  });
});

const finished = (scores: number[], ranking: RankingEntry[]): PlayerUpdate => {
  const update = makeUpdate(
    { seats: seatsNamed('Ana', 'Bruno', 'Carla'), phase: 'game-over', toAct: null, scores },
    9,
  );
  return { ...update, view: { ...update.view, hand: [], finalRanking: ranking } };
};
const entry = (seat: number, score: number, place: number): RankingEntry => ({
  seat,
  score,
  place,
});

describe('VC-527: the game over screen', () => {
  it.each([
    [
      'a shared first place',
      [5, 5, 1],
      [entry(0, 5, 1), entry(1, 5, 1), entry(2, 1, 3)],
      'Empate entre Ana y Bruno',
      [
        ['1', 'AAna', '5'],
        ['1', 'BBruno', '5'],
        ['3', 'CCarla', '1'],
      ],
    ],
    [
      'the player winning',
      [5, 2, 1],
      [entry(0, 5, 1), entry(1, 2, 2), entry(2, 1, 3)],
      '¡Ganaste!',
      [
        ['1', 'AAna', '5'],
        ['2', 'BBruno', '2'],
        ['3', 'CCarla', '1'],
      ],
    ],
    [
      'a rival winning',
      [1, 2, 6],
      [entry(2, 6, 1), entry(1, 2, 2), entry(0, 1, 3)],
      'Ganó Carla',
      [
        ['1', 'CCarla', '6'],
        ['2', 'BBruno', '2'],
        ['3', 'AAna', '1'],
      ],
    ],
  ])('with %s', async (_, scores, ranking, line, rows) => {
    await load(finished(scores, ranking));

    expect(screen.getByText(line)).toBeTruthy();
    expect(rankingRows()).toEqual(rows);
    // The sheet is inline, and the table, status line and dialog button are gone.
    expect(sheetRows()).toEqual([['Total', ...scores.map(String)]]);
    expect(screen.queryByRole('table', { name: 'Mesa' })).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    // The only buttons left are the theme options.
    const theme = screen.getByRole('group', { name: 'Tema' });
    expect(screen.getAllByRole('button').every((button) => theme.contains(button))).toBe(true);
    expect(screen.getByRole('link', { name: 'Nueva partida' }).getAttribute('href')).toBe('/');
    expect(screen.queryByRole('link', { name: 'Salir' })).toBeNull();
    expect(readSlot(localStorage)).toEqual({ ...slot, finished: true });
  });

  it('marks only its own slot finished', async () => {
    writeSlot(localStorage, slot);
    const api = inProcessApi();
    api.failNext({ status: 200, body: finished([1, 0, 0], [entry(0, 1, 1)]) });
    const other = { ...slot, gameId: 'other' };
    const answer = api.fetch;
    api.fetch = (url, init) => {
      writeSlot(localStorage, other);
      return answer(url, init);
    };

    renderWithDeps(<GamePage gameId="g" />, { api });
    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(screen.getByText('¡Ganaste!')).toBeTruthy();
    expect(readSlot(localStorage)).toEqual(other);
  });

  it('still shows when the slot cannot be written (VC-529)', async () => {
    const api = inProcessApi();
    api.failNext({ status: 200, body: finished([1, 0, 0], [entry(0, 1, 1)]) });
    const setItem = vi.fn(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    localStorage.setItem(SLOT_KEY, JSON.stringify(slot));

    renderWithDeps(<GamePage gameId="g" />, {
      api,
      storage: () => ({ ...localStorage, getItem: () => JSON.stringify(slot), setItem }),
    });
    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(setItem).toHaveBeenCalled();
    expect(screen.getByText('¡Ganaste!')).toBeTruthy();
  });
});
