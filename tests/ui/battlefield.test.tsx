// The table: VC-510, VC-511 and VC-512.
import { cleanup, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { GamePage } from '@/app/_client/game-page';
import { takeKeptUpdate } from '@/app/_client/kept-update';
import { writeSlot } from '@/app/_client/slot';
import type { PlayerUpdate } from '@/src/domain/types';
import { makeUpdate, seatsNamed } from './support/games';
import { inProcessApi } from './support/in-process-api';
import { renderWithDeps } from './support/render';

beforeEach(() => {
  takeKeptUpdate('');
  writeSlot(localStorage, { gameId: 'g', seatToken: 'token', finished: false });
});

async function show(update: PlayerUpdate) {
  const api = inProcessApi();
  api.failNext({ status: 200, body: update });
  renderWithDeps(<GamePage gameId="g" />, { api });
  return screen.findByRole('table', { name: 'Mesa' });
}

const columns = () => screen.getAllByRole('columnheader');
/** The seat rows, without the header row. */
const rows = () => screen.getAllByRole('row').slice(1);
const label = (row: HTMLElement) =>
  within(within(row).getByRole('rowheader')).getByRole('img', { name: /en mano$/ });
const cells = (row: HTMLElement) => within(row).getAllByRole('cell');

const fourSeats = seatsNamed('Ana', 'Bruno', 'Carla', 'Diego');

describe('VC-510: piles and rows', () => {
  it('has 6 piles for 12 cards, the trump on each, and the player last', async () => {
    await show(
      makeUpdate({
        seats: fourSeats,
        pileCount: 6,
        cardsPerPlayer: 12,
        round: 10,
        trump: 'H',
      }),
    );

    expect(columns().map((column) => column.firstElementChild!.textContent)).toEqual(
      [1, 2, 3, 4, 5, 6].map((pile) => `Pila ${pile}`),
    );
    const trumps = columns().map((column) =>
      within(column).getByRole('img', { name: 'corazones' }).getAttribute('aria-label'),
    );
    expect(trumps).toEqual(Array.from({ length: 6 }, () => 'corazones'));
    expect(rows().map((row) => label(row).getAttribute('aria-label')!.split(',')[0])).toEqual([
      'Bruno',
      'Carla',
      'Diego',
      'Ana',
    ]);
    expect(rows().every((row) => cells(row).length === 6)).toBe(true);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Ronda 10 de 10 · 12 cartas',
    );
  });

  it('has 2 piles for 3 cards', async () => {
    await show(makeUpdate());

    expect(columns()).toHaveLength(2);
    expect(rows()).toHaveLength(2);
  });
});

describe('VC-511: cells', () => {
  it("shows the player's faces numbered and a rival's back with the count", async () => {
    await show(
      makeUpdate({
        piles: [['QH', '3S'], []],
        pileCounts: [
          [2, 0],
          [3, 0],
        ],
      }),
    );
    const [rival, player] = rows() as [HTMLElement, HTMLElement];

    const faces = within(cells(player)[0]!).getAllByRole('listitem');
    expect(faces.map((face) => face.getAttribute('aria-label'))).toEqual([
      '1: Reina de corazones',
      '2: 3 de picas',
    ]);
    expect(faces.map((face) => face.textContent)).toEqual(['1Q', '23']);
    expect(within(cells(player)[1]!).getByRole('img', { name: 'Vacía' })).toBeTruthy();

    const backs = within(cells(rival)[0]!).getAllByRole('img');
    expect(backs).toHaveLength(1);
    expect(backs[0]!.textContent).toBe('3\u00a0cartas');
    expect(within(rival).queryByRole('listitem')).toBeNull();
    expect(rival.querySelector('[data-suit]')).toBeNull();
    expect(within(cells(rival)[1]!).getByRole('img', { name: 'Vacía' })).toBeTruthy();
  });
});

describe('VC-512: row labels and marks', () => {
  it('has a pawn with initial and colour, the hand count and the accessible name', async () => {
    await show(makeUpdate({ seats: fourSeats, handCounts: [3, 2, 1, 0], dealer: 2, toAct: 1 }));

    const expected = [
      [1, 'B', 'Bruno, 2 cartas en mano', '2'],
      [2, 'C', 'Carla, 1 cartas en mano', '1'],
      [3, 'D', 'Diego, 0 cartas en mano', '0'],
      [0, 'A', 'Ana, 3 cartas en mano', '3'],
    ] as const;
    rows().forEach((row, index) => {
      const [seat, initial, name, count] = expected[index]!;
      const banner = label(row);
      expect(banner.getAttribute('aria-label')).toBe(name);
      const pawn = banner.querySelector<HTMLElement>('[data-seat]')!;
      expect(pawn.textContent).toBe(initial);
      expect(pawn.style.background).toBe(`var(--pawn-${seat})`);
      expect(banner.lastElementChild!.textContent).toBe(`${count} en mano`);
    });

    const [bruno, carla] = rows() as [HTMLElement, HTMLElement];
    expect(within(carla).getByText('Reparte')).toBeTruthy();
    expect(screen.getAllByText('Reparte')).toHaveLength(1);
    expect(rows().filter((row) => row.getAttribute('aria-current') === 'true')).toEqual([bruno]);
  });

  it('marks the dealer when nobody is to act', async () => {
    await show(makeUpdate({ toAct: null }));

    expect(screen.getAllByText('Reparte')).toHaveLength(1);
    expect(rows().some((row) => row.hasAttribute('aria-current'))).toBe(false);
  });

  it('shows the hand with every card disabled', async () => {
    cleanup();
    await show(makeUpdate());

    const buttons = within(screen.getByRole('list', { name: 'Tu mano' })).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'As de picas',
      '10 de corazones',
      '4 de tréboles',
    ]);
    expect(buttons.every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
  });
});
