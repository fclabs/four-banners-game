// Spec 10: the screen names the trump, explains each position and each closed pile.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Battlefield } from '@/app/_client/battlefield';
import { RulesDialog } from '@/app/_client/rules-dialog';
import { SidePanel } from '@/app/_client/side-panel';
import { tableFromView } from '@/app/_client/table-model';
import { stubDialog } from './support/dialog';
import { makeUpdate } from './support/games';
import { renderWithDeps } from './support/render';

const table = tableFromView(makeUpdate({ trump: 'H' }).view);

describe('the rules dialog', () => {
  it('takes the focus on its title, not on Cerrar', async () => {
    stubDialog();
    renderWithDeps(<RulesDialog />);
    await userEvent.click(screen.getByRole('button', { name: 'Cómo se juega' }));

    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }));
  });
});

describe('a pile that takes no card', () => {
  it('says whether it is full or the empty piles come first', () => {
    const [own, rival] = table.seats;
    const full = {
      ...table,
      seats: [
        { ...own!, cells: [{ count: 2, faces: ['AS', 'KS'] as const }, own!.cells[1]!] },
        rival!,
      ],
    };
    const placing = { piles: [2], choosing: true, onPlace: () => {} };
    const shown = renderWithDeps(<Battlefield table={full as typeof table} placing={placing} />);
    expect(screen.getByText('Llena')).toBeTruthy();
    shown.unmount?.();

    renderWithDeps(<Battlefield table={table} placing={{ ...placing, piles: [1] }} />);
    expect(screen.getByText('Primero las vacías')).toBeTruthy();
  });
});

describe('a resolved pile', () => {
  it('lists each position with its winner and why', () => {
    const [own, rival] = table.seats;
    const resolved = {
      ...table,
      seats: [
        { ...own!, cells: [{ count: 3, faces: ['9S', '4H', 'KC'] }] },
        { ...rival!, cells: [{ count: 2, faces: ['QS', 'AS'] }] },
      ],
      winners: [[1, 0, null]],
      result: { pile: 1, leader: 1, leadSuit: 'S', points: [1, 1] },
    } as typeof table;
    renderWithDeps(<SidePanel table={resolved} />);

    const positions = within(screen.getByRole('list', { name: 'Por posición' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(positions).toEqual([
      '1.ª: Bruno con Q (palo de salida)',
      '2.ª: Ana con 4 (triunfo)',
      '3.ª: nadie suma, hay una sola carta',
    ]);
  });
});
