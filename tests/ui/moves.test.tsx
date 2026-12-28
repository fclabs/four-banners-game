// Placing cards and the move failures: VC-508 (move), VC-513, VC-514, VC-515 (pending move),
// VC-516, VC-518, VC-519 and VC-528.
import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { submitMove } from '@/app/_client/api';
import { cardLabel } from '@/app/_client/cards';
import { GamePage } from '@/app/_client/game-page';
import { takeKeptUpdate } from '@/app/_client/kept-update';
import { NewGamePage } from '@/app/_client/new-game-page';
import { readSlot, writeSlot } from '@/app/_client/slot';
import type { PlayerUpdate } from '@/src/domain/types';
import { makeUpdate, startGame } from './support/games';
import { type Failure, inProcessApi, type InProcessApi } from './support/in-process-api';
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

const table = () => screen.findByRole('table', { name: 'Mesa' });
const hand = () =>
  within(screen.getByRole('list', { name: 'Tu mano' })).getAllByRole<HTMLButtonElement>('button');
const handCard = (card: Parameters<typeof cardLabel>[0]) =>
  within(screen.getByRole('list', { name: 'Tu mano' })).getByRole('button', {
    name: cardLabel(card).name,
  });
const places = () => screen.queryAllByRole('button', { name: /^Colocar acá/ });
const status = () => screen.getByRole('status').textContent;
const retry = () => screen.queryByRole('button', { name: 'Reintentar' });
const posts = (api: InProcessApi) => api.calls.filter(({ method }) => method === 'POST');
const gets = (api: InProcessApi) => api.calls.filter(({ method }) => method === 'GET');
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Lets the rivals' placements replay: one hold per `act`, so each next timer gets set. */
async function replayed() {
  for (let step = 0; step < 12; step += 1) await wait(600);
}
const allDisabled = () => hand().every((button) => button.disabled);

const ADVANCED = 'La partida avanzó. Elegí de nuevo.';
const REJECTED = 'No se pudo jugar esa carta. Elegí de nuevo.';

/** A real game, loaded on screen, with the recorded calls cleared. */
async function open() {
  const api = inProcessApi();
  const game = await startGame(api);
  const view = renderWithDeps(<GamePage gameId={game.gameId} />, { api });
  await table();
  api.calls.length = 0;
  return { ...game, ...view, api };
}

/** Selects the card of the first legal move and presses its first legal cell. */
async function playFirst(update: PlayerUpdate) {
  await user.click(handCard(update.legalMoves[0]!.card));
  await user.click(places()[0]!);
  await wait(0);
}

describe('VC-513: selecting', () => {
  const update: PlayerUpdate = {
    ...makeUpdate({
      piles: [['QH', '3S'], []],
      pileCounts: [
        [2, 0],
        [2, 0],
      ],
    }),
    legalMoves: [
      { id: 'place:AS:2', card: 'AS', pile: 2 },
      { id: 'place:10H:1', card: '10H', pile: 1 },
      { id: 'place:10H:2', card: '10H', pile: 2 },
    ],
  };
  const names = () => places().map((button) => button.getAttribute('aria-label'));

  it('offers exactly the legal piles of the selected card, with the matching status', async () => {
    writeSlot(localStorage, { gameId: 'g', seatToken: 'token', finished: false });
    const api = inProcessApi();
    api.failNext({ status: 200, body: update });
    renderWithDeps(<GamePage gameId="g" />, { api });
    await table();
    expect(status()).toBe('Tu turno: elegí una carta');
    expect(places()).toEqual([]);

    await user.click(handCard('AS'));
    expect(handCard('AS').getAttribute('aria-pressed')).toBe('true');
    expect(names()).toEqual(['Colocar acá, pila 2']);
    expect(places()[0]!.textContent).toBe('Colocar acá');
    expect(status()).toBe('Elegí una pila');

    await user.click(handCard('10H'));
    expect(handCard('AS').getAttribute('aria-pressed')).toBe('false');
    expect(names()).toEqual(['Colocar acá, pila 1', 'Colocar acá, pila 2']);
    // Only the player's row has buttons.
    const rows = screen.getAllByRole('row').slice(1);
    expect(within(rows[0]!).queryByRole('button')).toBeNull();

    await user.click(handCard('10H'));
    expect(handCard('10H').getAttribute('aria-pressed')).toBe('false');
    expect(places()).toEqual([]);
    expect(status()).toBe('Tu turno: elegí una carta');

    // A card with no legal move is not selected.
    await user.click(handCard('4C'));
    expect(handCard('4C').getAttribute('aria-pressed')).toBe('false');
  });
});

describe('VC-514: one press, one move', () => {
  it('sends once when a cell is pressed twice, then shows the answer', async () => {
    const { api, update, seatToken } = await open();
    const legal = update.legalMoves[0]!;
    await user.click(handCard(legal.card));
    const cell = places()[0]!;

    act(() => {
      fireEvent.click(cell);
      fireEvent.click(cell);
    });
    await wait(0);

    expect(posts(api)).toHaveLength(1);
    expect(posts(api)[0]!.headers.authorization).toBe(`Bearer ${seatToken}`);
    expect(posts(api)[0]!.body).toEqual({
      version: update.version,
      moveId: legal.id,
      clientRequestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(hand()).toHaveLength(update.view.hand.length - 1);
    await replayed();
    expect(status()).toBe('Tu turno: elegí una carta');
    expect(places()).toEqual([]);
  });
});

describe('VC-515: a pending move', () => {
  it('disables the hand and offers no cell', async () => {
    const { api, update } = await open();
    api.failNext('hang');

    await playFirst(update);

    expect(allDisabled()).toBe(true);
    expect(places()).toEqual([]);
    expect(status()).toBe('Juegan los rivales…');
  });
});

describe('VC-516: transport failures', () => {
  it('resends the same body after 1, 2 and 4 s', async () => {
    const { api, update } = await open();
    // 429 is a status no requirement names, so it is retried too (VC-519).
    api.failNext('reject-before', { status: 500 }, { status: 429 });

    await playFirst(update);
    for (const [before, sent] of [
      [999, 1],
      [1, 2],
      [1999, 2],
      [1, 3],
      [3999, 3],
      [1, 4],
    ] as const) {
      await wait(before);
      expect(posts(api)).toHaveLength(sent);
    }

    expect(new Set(posts(api).map(({ init }) => init.body)).size).toBe(1);
    expect(retry()).toBeNull();
    expect(hand()).toHaveLength(update.view.hand.length - 1);
  });

  it('offers Reintentar after four failures, one send per press', async () => {
    const { api, update } = await open();
    const failures: Failure[] = Array(5).fill('reject-before');
    api.failNext(...failures);

    await playFirst(update);
    await wait(7_000);
    expect(posts(api)).toHaveLength(4);
    expect(status()).toBe('No se pudo enviar la jugada.');
    expect(allDisabled()).toBe(true);
    expect(places()).toEqual([]);

    await user.click(retry()!);
    await wait(30_000);
    expect(posts(api)).toHaveLength(5);
    expect(status()).toBe('No se pudo enviar la jugada.');

    await user.click(retry()!);
    await wait(0);
    expect(posts(api)).toHaveLength(6);
    expect(new Set(posts(api).map(({ init }) => init.body)).size).toBe(1);
    expect(retry()).toBeNull();
    await replayed();
    expect(allDisabled()).toBe(false);
  });

  it('aborts a request with no answer at 20 s and resends', async () => {
    const { api, update } = await open();
    api.failNext('hang');

    await playFirst(update);
    await wait(19_999);
    expect(posts(api)[0]!.init.signal!.aborted).toBe(false);
    await wait(1);
    expect(posts(api)[0]!.init.signal!.aborted).toBe(true);
    await wait(1_000);

    expect(posts(api)).toHaveLength(2);
    expect(posts(api)[1]!.init.body).toBe(posts(api)[0]!.init.body);
  });

  it('applies the move once when the answer was lost', async () => {
    const { api, update } = await open();
    api.failNext('reject-after');

    await playFirst(update);
    await wait(1_000);

    expect(posts(api)).toHaveLength(2);
    expect(hand()).toHaveLength(update.view.hand.length - 1);
  });

  it('stops resending once the page is left', async () => {
    const { api, update, unmount } = await open();
    api.failNext('reject-before');

    await playFirst(update);
    unmount();
    await wait(10_000);

    expect(posts(api)).toHaveLength(1);
  });
});

describe('VC-518: 409', () => {
  async function conflict() {
    const game = await open();
    const { api, gameId, seatToken, update } = game;
    // The game advances elsewhere.
    const moved = await submitMove(
      { fetch: api.fetch, setTimeout, clearTimeout },
      gameId,
      seatToken,
      { version: update.version, moveId: update.legalMoves[0]!.id, clientRequestId: 'elsewhere' },
    );
    if (moved.kind !== 'ok') throw new Error(moved.kind);
    api.calls.length = 0;
    await playFirst(update);
    return game;
  }

  it('shows the returned view and a notice that lasts 4 s', async () => {
    const { api, update } = await conflict();

    expect(screen.getByText(ADVANCED)).toBeTruthy();
    expect(hand()).toHaveLength(update.view.hand.length - 1);
    expect(allDisabled()).toBe(false);
    expect(posts(api)).toHaveLength(1);
    expect(gets(api)).toEqual([]);

    await wait(3_999);
    expect(screen.getByText(ADVANCED)).toBeTruthy();
    await wait(1);
    expect(screen.queryByText(ADVANCED)).toBeNull();
  });

  it('drops the notice when another move starts', async () => {
    const { api } = await conflict();
    api.failNext('hang');

    await user.click(hand()[0]!);
    await user.click(places()[0]!);

    expect(screen.queryByText(ADVANCED)).toBeNull();
  });
});

describe('VC-519: a rejected move', () => {
  it.each([400, 403, 413, 422])('on %i reads again and says so', async (code) => {
    const { api, gameId, update } = await open();
    api.failNext({ status: code });

    await playFirst(update);

    expect(gets(api).map(({ path }) => path)).toEqual([`/api/games/${gameId}?since=0`]);
    expect(posts(api)).toHaveLength(1);
    expect(screen.getByText(REJECTED)).toBeTruthy();
    expect(hand()).toHaveLength(update.view.hand.length);
    expect(allDisabled()).toBe(false);
    expect(status()).toMatch(/Tu turno: elegí una carta$/);
    await wait(4_000);
    expect(screen.queryByText(REJECTED)).toBeNull();
  });

  it('offers Reintentar for a failed read, which repeats the read', async () => {
    const { api, update } = await open();
    api.failNext({ status: 422 }, 'reject-before');

    await playFirst(update);
    expect(screen.getByText('No pudimos cargar la partida.')).toBeTruthy();

    await user.click(retry()!);
    await table();

    expect(gets(api)).toHaveLength(2);
    expect(posts(api)).toHaveLength(1);
    expect(screen.getByText(REJECTED)).toBeTruthy();
    expect(allDisabled()).toBe(false);
  });

  it('treats a lost game on the read as FR-508', async () => {
    const { api, update } = await open();
    api.failNext({ status: 422 }, { status: 404 });

    await playFirst(update);

    expect(screen.getByText('Esta partida ya no existe.')).toBeTruthy();
    expect(readSlot(localStorage)).toBeNull();
  });
});

describe('VC-508: a move on a game that cannot be played', () => {
  it.each([
    [401, 'El acceso a esta partida ya no es válido.'],
    [404, 'Esta partida ya no existe.'],
    [410, 'Esta partida ya no se puede jugar en esta versión.'],
  ])('on %i says why and removes only its own slot', async (code, message) => {
    for (const replaced of [false, true]) {
      const { api, update, unmount } = await open();
      const other = { gameId: 'other', seatToken: 't', finished: false };
      if (replaced) writeSlot(localStorage, other);
      api.failNext({ status: code });

      await playFirst(update);

      expect(screen.getByText(message)).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Nueva partida' }).getAttribute('href')).toBe('/');
      expect(readSlot(localStorage)).toEqual(replaced ? other : null);
      unmount();
    }
  });
});

describe('VC-528: leaving after a move', () => {
  it('reads once and shows the same view', async () => {
    const { api, gameId, update, container, unmount } = await open();
    await playFirst(update);
    await replayed();
    const shown = container.innerHTML;
    unmount();

    const home = renderWithDeps(<NewGamePage />, { api });
    const link = screen.getByRole('link', { name: 'Continuar partida' });
    expect(link.getAttribute('href')).toBe(`/game/${gameId}`);
    home.unmount();
    api.calls.length = 0;
    const again = renderWithDeps(<GamePage gameId={gameId} />, { api });
    await table();

    expect(api.calls.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `GET /api/games/${gameId}?since=0`,
    ]);
    expect(again.container.innerHTML).toBe(shown);
  });
});
