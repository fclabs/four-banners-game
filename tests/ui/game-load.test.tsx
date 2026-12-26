// The game page's load and error states: VC-506, VC-507, VC-508 (load), VC-509, VC-524, VC-528
// (without a move), VC-529 (read part), and the handover of FR-502.
import { act, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamePage } from '@/app/_client/game-page';
import { keepUpdate, takeKeptUpdate } from '@/app/_client/kept-update';
import { NewGamePage } from '@/app/_client/new-game-page';
import { readSlot, SLOT_KEY, writeSlot } from '@/app/_client/slot';
import { makeUpdate, startGame } from './support/games';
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

const slot = { gameId: 'g', seatToken: 'token', finished: false };
const table = () => screen.findByRole('table', { name: 'Mesa' });
const newGameLink = () => screen.getByRole('link', { name: 'Nueva partida' });
const requests = (api: ReturnType<typeof inProcessApi>) =>
  api.calls.map(({ method, path }) => `${method} ${path}`);

function fail(): never {
  throw new DOMException('denied', 'SecurityError');
}

describe('VC-506: no access', () => {
  it.each([
    ['no slot', null],
    ['a slot for another game', JSON.stringify(slot)],
  ])('says so with %s and calls nothing', async (_, raw) => {
    if (raw !== null) localStorage.setItem(SLOT_KEY, raw);

    const { api } = renderWithDeps(<GamePage gameId="x" />);

    expect(await screen.findByText('No tenés acceso a esta partida.')).toBeTruthy();
    expect(newGameLink().getAttribute('href')).toBe('/');
    expect(api.calls).toEqual([]);
  });

  it('says so when reading the storage throws (VC-529)', async () => {
    const { api } = renderWithDeps(<GamePage gameId="g" />, {
      storage: () => ({ ...localStorage, getItem: fail }),
    });

    expect(await screen.findByText('No tenés acceso a esta partida.')).toBeTruthy();
    expect(api.calls).toEqual([]);
  });
});

describe('VC-507: loading a game', () => {
  it('shows Cargando…, reads once with since=0 and shows the current view at once', async () => {
    const api = inProcessApi();
    const { gameId, seatToken, update } = await startGame(api, 2);

    renderWithDeps(<GamePage gameId={gameId} />, { api });
    expect(screen.getByText('Cargando…')).toBeTruthy();
    await table();

    expect(requests(api)).toEqual([`GET /api/games/${gameId}?since=0`]);
    expect(api.calls[0]!.headers.authorization).toBe(`Bearer ${seatToken}`);
    // No replay: the view is complete without any time passing.
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      `Ronda 3 de ${update.view.rounds} · 5 cartas`,
    );
    const hand = within(screen.getByRole('list', { name: 'Tu mano' }));
    expect(hand.getAllByRole('button')).toHaveLength(update.view.hand.length);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(document.body.innerHTML).not.toContain(seatToken);
  });
});

describe('VC-508: a game that cannot be played', () => {
  it.each([
    [401, 'El acceso a esta partida ya no es válido.'],
    [404, 'Esta partida ya no existe.'],
    [410, 'Esta partida ya no se puede jugar en esta versión.'],
  ])('on %i says why and removes its own slot', async (status, message) => {
    writeSlot(localStorage, slot);
    const api = inProcessApi();
    api.failNext({ status });

    renderWithDeps(<GamePage gameId="g" />, { api });

    expect(await screen.findByText(message)).toBeTruthy();
    expect(newGameLink().getAttribute('href')).toBe('/');
    expect(readSlot(localStorage)).toBeNull();
  });

  it.each([401, 404, 410])('on %i keeps a slot that now holds another game', async (status) => {
    writeSlot(localStorage, slot);
    const api = inProcessApi();
    api.failNext({ status });
    const other = { ...slot, gameId: 'other' };
    const answer = api.fetch;
    api.fetch = (url, init) => {
      writeSlot(localStorage, other);
      return answer(url, init);
    };

    renderWithDeps(<GamePage gameId="g" />, { api });
    await screen.findByRole('link', { name: 'Nueva partida' });

    expect(readSlot(localStorage)).toEqual(other);
  });

  it('still shows the message when removing throws (VC-529)', async () => {
    writeSlot(localStorage, slot);
    const api = inProcessApi();
    api.failNext({ status: 404 });

    renderWithDeps(<GamePage gameId="g" />, {
      api,
      storage: () => ({ ...localStorage, getItem: () => JSON.stringify(slot), removeItem: fail }),
    });

    expect(await screen.findByText('Esta partida ya no existe.')).toBeTruthy();
  });
});

describe('VC-509: a failed load', () => {
  it.each([
    ['a network error', 'reject-before' as const],
    ['a 500', { status: 500 }],
    ['a wrong shape', { status: 200, body: {} }],
  ])('on %s keeps the slot and reads again on Reintentar', async (_, failure) => {
    const api = inProcessApi();
    const { gameId } = await startGame(api);
    api.failNext(failure);

    renderWithDeps(<GamePage gameId={gameId} />, { api });
    expect(await screen.findByText('No pudimos cargar la partida.')).toBeTruthy();
    expect(readSlot(localStorage)!.gameId).toBe(gameId);

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    await table();

    expect(requests(api)).toEqual(Array(2).fill(`GET /api/games/${gameId}?since=0`));
  });
});

describe('FR-502: the handed-over update', () => {
  it('is shown without a GET, also in strict mode, and only once', async () => {
    writeSlot(localStorage, slot);
    keepUpdate('g', makeUpdate());

    const first = renderWithDeps(
      <StrictMode>
        <GamePage gameId="g" />
      </StrictMode>,
    );
    await table();
    expect(first.api.calls).toEqual([]);
    first.unmount();

    const api = inProcessApi();
    api.failNext({ status: 200, body: makeUpdate() });
    renderWithDeps(<GamePage gameId="g" />, { api });
    await table();
    expect(requests(api)).toEqual(['GET /api/games/g?since=0']);
  });
});

describe('VC-524: reload during a battle', () => {
  it('shows the latest view with no replay', async () => {
    const api = inProcessApi();
    // The last move of round 1 is the one whose response holds the battle.
    const { gameId, update } = await startGame(api, 1);
    expect(update.events.map((event) => event.type)).toContain('pile-revealed');

    const { container } = renderWithDeps(<GamePage gameId={gameId} />, { api });
    await table();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Ronda 2 de /);
    expect(screen.getByRole('status').textContent).not.toContain('Batalla');
    const shown = container.innerHTML;
    // Longer than the two piles of a battle would take.
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(container.innerHTML).toBe(shown);
  });
});

describe('VC-528: leaving and continuing', () => {
  it('reads once again and shows the same view', async () => {
    const api = inProcessApi();
    const { gameId } = await startGame(api, 1);

    const first = renderWithDeps(<GamePage gameId={gameId} />, { api });
    await table();
    expect(screen.getByRole('link', { name: 'Salir' }).getAttribute('href')).toBe('/');
    const shown = first.container.innerHTML;
    first.unmount();

    const home = renderWithDeps(<NewGamePage />, { api });
    const link = screen.getByRole('link', { name: 'Continuar partida' });
    expect(link.getAttribute('href')).toBe(`/game/${gameId}`);
    home.unmount();

    api.calls.length = 0;
    const second = renderWithDeps(<GamePage gameId={gameId} />, { api });
    await table();

    expect(requests(api)).toEqual([`GET /api/games/${gameId}?since=0`]);
    expect(second.container.innerHTML).toBe(shown);
  });
});
