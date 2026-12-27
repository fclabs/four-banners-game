// VC-505: the rules dialog.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NewGamePage } from '@/app/_client/new-game-page';
import { stubDialog } from './support/dialog';
import { renderWithDeps } from './support/render';

let dialog: ReturnType<typeof stubDialog>;
beforeEach(() => {
  dialog = stubDialog();
});
afterEach(() => dialog.restore());

const opener = () => screen.getByRole('button', { name: 'Cómo se juega' });

describe('VC-505: the rules dialog', () => {
  it('opens as a named modal that covers the rules', async () => {
    const user = userEvent.setup();
    renderWithDeps(<NewGamePage />);
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(opener());

    const rules = screen.getByRole('dialog', { name: 'Cómo se juega' });
    expect(dialog.showModal).toHaveBeenCalledTimes(1);
    const text = rules.textContent;
    expect(text).toContain('un solo palo de triunfo para todas las pilas');
    expect(text).toContain('Después de repartir');
    expect(text).toContain('si un solo jugador tiene carta en una posición, nadie suma');
    expect(text).not.toContain('Las pilas 5 y 6 van sin triunfo');
    expect(text).toContain('Toda pila tiene que terminar con al menos una carta');
    expect(text).toContain('6 pilas de hasta 6');
    expect(text).toContain('En cada posición gana el triunfo más alto');
    expect(text).toContain('En cada pila siguiente sale quien ganó más puntos');
    expect(text).toContain('Cada posición ganada a otra carta vale 1 punto');
  });

  it.each(['Cerrar', 'Escape'])('closes with %s and returns the focus', async (way) => {
    const user = userEvent.setup();
    renderWithDeps(<NewGamePage />);
    await user.click(opener());
    const close = within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar' });
    close.focus();

    if (way === 'Cerrar') await user.click(close);
    else await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener());

    // It opens again.
    await user.click(opener());
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
