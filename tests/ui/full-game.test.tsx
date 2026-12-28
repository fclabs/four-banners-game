// Whole games played only through the UI against the real handlers: VC-526 (ranking, sheet, slot,
// no continue link) and VC-530 (where the token goes and which cards are rendered).
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamePage } from '@/app/_client/game-page';
import { takeKeptUpdate } from '@/app/_client/kept-update';
import { NewGamePage } from '@/app/_client/new-game-page';
import { readSlot } from '@/app/_client/slot';
import type { Card, PlayerUpdate } from '@/src/domain/types';
import { inProcessApi, type InProcessApi } from './support/in-process-api';
import { renderWithDeps, useFakeClock } from './support/render';
import { rankingRows, sheetRows } from './support/sheet';

beforeEach(() => {
  useFakeClock();
  takeKeptUpdate('');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const RANKS: Record<string, string> = { As: 'A', Rey: 'K', Reina: 'Q', Jota: 'J' };
const SUITS: Record<string, string> = { picas: 'S', corazones: 'H', diamantes: 'D', tréboles: 'C' };
const NAMED = /(As|Rey|Reina|Jota|10|[2-9]) de (picas|corazones|diamantes|tréboles)/g;

/** Every card on the page, by accessible name or text and by printed face. */
function renderedCards(): Set<string> {
  const labels = Array.from(document.querySelectorAll('[aria-label]'), (element) =>
    element.getAttribute('aria-label'),
  );
  const named = Array.from(
    `${labels.join('|')}|${document.body.textContent}`.matchAll(NAMED),
    ([, rank, suit]) => `${RANKS[rank!] ?? rank}${SUITS[suit!]}`,
  );
  const printed = Array.from(document.querySelectorAll('svg[data-suit]')).flatMap((icon) => {
    const rank = icon.parentElement!.textContent!;
    return /^([AKQJ]|10|[2-9])$/.test(rank) ? [`${rank}${icon.getAttribute('data-suit')}`] : [];
  });
  return new Set([...named, ...printed]);
}

/** Collects the cards of every answer, as it arrives, and of every move sent. */
function carriedCards(api: InProcessApi): Set<string> {
  const carried = new Set<string>();
  const add = (cards: readonly Card[]) => cards.forEach((card) => carried.add(card));
  const answer = api.fetch;
  api.fetch = async (url, init) => {
    if (typeof init?.body === 'string') {
      const { moveId } = JSON.parse(init.body) as { moveId?: string };
      if (moveId !== undefined) add([moveId.split(':')[1] as Card]);
    }
    const response = await answer(url, init);
    const body = (await response.clone().json()) as PlayerUpdate & { update?: PlayerUpdate };
    const update = body.update ?? body;
    add(update.view.hand);
    add(update.view.piles.flat());
    add(update.legalMoves.map((move) => move.card));
    for (const event of update.events) {
      if (event.type === 'pile-revealed') add(event.cards.flat());
    }
    return response;
  };
  return carried;
}

const overHeading = () => screen.queryByRole('heading', { name: 'Fin de la partida' });
const enabledCards = () =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>('ul[aria-label="Tu mano"] button'),
  ).filter((button) => !button.disabled);
const placeButton = () =>
  document.querySelector<HTMLButtonElement>('button[aria-label^="Colocar acá"]');

/** Plays from the new-game page to the game-over screen; `check` runs after every change. */
async function playThrough(api: InProcessApi, aiCount: number, check: () => void) {
  const { navigated } = renderWithDeps(<NewGamePage />, { api });
  fireEvent.change(screen.getByLabelText('Tu nombre'), { target: { value: 'Ana' } });
  fireEvent.change(screen.getByLabelText('Rivales'), { target: { value: String(aiCount) } });
  fireEvent.click(screen.getByRole('button', { name: 'Jugar' }));
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(navigated).toHaveLength(1);
  cleanup();

  const { gameId } = readSlot(localStorage)!;
  renderWithDeps(<GamePage gameId={gameId} />, { api });
  let moves = 0;
  for (let step = 0; step < 2_000 && overHeading() === null; step += 1) {
    const card = enabledCards()[0];
    const onward = screen.queryByRole('button', { name: /Siguiente ronda|Ver resultado/ });
    if (onward !== null) {
      fireEvent.click(onward);
      await act(() => vi.advanceTimersByTimeAsync(0));
    } else if (card === undefined) {
      // One replay hold per `act`, so that each next timer gets set.
      await act(() => vi.advanceTimersByTimeAsync(3_000));
    } else {
      // Not finished while the game goes on.
      expect(readSlot(localStorage)!.finished).toBe(false);
      fireEvent.click(card);
      fireEvent.click(placeButton()!);
      moves += 1;
      await act(() => vi.advanceTimersByTimeAsync(0));
    }
    check();
  }
  return { gameId, moves };
}

describe.each([1, 5])('VC-526 and VC-530: a full game with %i rivals', (aiCount) => {
  it('ends on the ranking, keeps the token in its header and renders no other card', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
      vi.spyOn(console, level),
    );
    const api = inProcessApi();
    const carried = carriedCards(api);
    let token = '';
    const seen = new Set<string>();
    const unexpected: string[] = [];
    let checks = 0;

    const { gameId, moves } = await playThrough(api, aiCount, () => {
      token ||= readSlot(localStorage)!.seatToken;
      expect(document.documentElement.outerHTML).not.toContain(token);
      for (const card of renderedCards()) {
        seen.add(card);
        if (!carried.has(card)) unexpected.push(card);
      }
      checks += 1;
    });

    expect(overHeading()).not.toBeNull();
    expect(unexpected).toEqual([]);
    expect(checks).toBeGreaterThan(moves);
    // The detector does see cards.
    expect(seen.size).toBeGreaterThan(20);

    // VC-530: the token travels only as the bearer of this game's routes, and is never logged.
    for (const { path, headers, init } of api.calls) {
      const { authorization, ...others } = headers;
      expect(path).not.toContain(token);
      expect(JSON.stringify(others)).not.toContain(token);
      expect(String(init.body ?? '')).not.toContain(token);
      const own = path.startsWith(`/api/games/${gameId}`);
      expect(authorization).toBe(own ? `Bearer ${token}` : undefined);
    }
    expect(api.calls).toHaveLength(moves + 1);
    expect(JSON.stringify(logs.flatMap((spy) => spy.mock.calls))).not.toContain(token);

    // VC-526.
    const { view } = await api.service.getUpdate(gameId, token);
    const names = view.seats.map(({ name }) => name);
    expect(rankingRows()).toEqual(
      view.finalRanking!.map(({ seat, score, place }) => [
        String(place),
        `${names[seat]![0]}${names[seat]}`,
        String(score),
      ]),
    );
    const winners = view.finalRanking!.filter(({ place }) => place === 1);
    const line =
      winners.length > 1
        ? /^Empate entre /
        : winners[0]!.seat === 0
          ? '¡Ganaste!'
          : `Ganó ${names[winners[0]!.seat]}`;
    expect(screen.getByText(line)).toBeTruthy();

    const rows = sheetRows();
    const totals = rows.pop()!;
    expect(rows.map(([round]) => Number(round))).toEqual(
      Array.from({ length: view.rounds }, (_, index) => index + 1),
    );
    expect(totals).toEqual(['Total', ...view.scores.map(String)]);
    expect(view.scores).toEqual(
      names.map((_, seat) => rows.reduce((sum, row) => sum + Number(row[seat + 1]), 0)),
    );

    expect(readSlot(localStorage)!.finished).toBe(true);
    cleanup();
    renderWithDeps(<NewGamePage />, { api });
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(screen.queryByRole('link', { name: 'Continuar partida' })).toBeNull();
  }, 60_000);
});
