// The theme: VC-602, VC-603, VC-604 and VC-619.
import { act, screen, within } from '@testing-library/react';
import { createElement, isValidElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamePage } from '@/app/_client/game-page';
import { takeKeptUpdate } from '@/app/_client/kept-update';
import { NewGamePage } from '@/app/_client/new-game-page';
import { SLOT_KEY, writeSlot } from '@/app/_client/slot';
import { readTheme, THEME_KEY, writeTheme } from '@/app/_client/theme';
import RootLayout from '@/app/layout';
import { makeUpdate } from './support/games';
import { inProcessApi } from './support/in-process-api';
import { renderWithDeps, useFakeClock } from './support/render';

vi.mock('next/font/local', () => ({ default: () => ({ variable: 'font' }) }));

let user: ReturnType<typeof useFakeClock>;

beforeEach(() => {
  user = useFakeClock();
  takeKeptUpdate('');
});

afterEach(() => {
  // A successful write forgets a choice that only memory held.
  writeTheme({ setItem: () => {} }, 'system');
  document.documentElement.removeAttribute('data-theme');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const dataTheme = () => document.documentElement.getAttribute('data-theme');
const toggle = () => within(screen.getByRole('group', { name: 'Tema' }));
const option = (name: string) => toggle().getByRole('button', { name });
const pressed = () =>
  toggle()
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent);

const slot = { gameId: 'g', seatToken: 'token', finished: false };

function fail(): never {
  throw new DOMException('denied', 'SecurityError');
}

/** The source of the script the root layout puts in `<head>`. */
function inlineScript(): string {
  const find = (node: ReactNode): string | undefined => {
    if (Array.isArray(node)) return node.map(find).find(Boolean);
    if (!isValidElement<Record<string, unknown>>(node)) return undefined;
    if (node.type === 'script') {
      return (node.props.dangerouslySetInnerHTML as { __html: string }).__html;
    }
    return find(node.props.children as ReactNode);
  };
  return find(RootLayout({ children: createElement('div') }))!;
}

const runInlineScript = () => new Function(inlineScript())();

async function loadGame(status: number, body?: unknown) {
  writeSlot(localStorage, slot);
  const api = inProcessApi();
  api.failNext({ status, body });
  renderWithDeps(<GamePage gameId="g" />, { api });
  await act(() => vi.advanceTimersByTimeAsync(0));
}

describe('VC-602: the toggle', () => {
  it('moves aria-pressed, sets data-theme and stores the choice', async () => {
    renderWithDeps(<NewGamePage />);
    expect(pressed()).toEqual(['Sistema']);

    for (const [name, value, attribute] of [
      ['Oscuro', 'dark', 'dark'],
      ['Claro', 'light', 'light'],
      ['Sistema', 'system', null],
    ] as const) {
      await user.click(option(name));
      expect(pressed()).toEqual([name]);
      expect(dataTheme()).toBe(attribute);
      expect(localStorage.getItem(THEME_KEY)).toBe(value);
    }
  });

  it.each([
    ['a ready table', makeUpdate()],
    [
      'game over',
      {
        ...makeUpdate({ phase: 'game-over', toAct: null }),
        view: {
          ...makeUpdate({ phase: 'game-over', toAct: null }).view,
          finalRanking: [
            { seat: 0, score: 1, place: 1 },
            { seat: 1, score: 0, place: 2 },
          ],
        },
      },
    ],
  ])('is in the header of %s', async (_, update) => {
    await loadGame(200, update);

    expect(screen.getByRole('group', { name: 'Tema' }).closest('header')).not.toBeNull();
  });

  it('is in the header of the no-access screen', async () => {
    renderWithDeps(<GamePage gameId="g" />);

    expect(await screen.findByText('No tenés acceso a esta partida.')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Tema' }).closest('header')).not.toBeNull();
  });
});

describe('VC-603: a saved dark', () => {
  it('is applied by the inline script alone, and pressed after mount', () => {
    localStorage.setItem(THEME_KEY, 'dark');

    runInlineScript();
    expect(dataTheme()).toBe('dark');

    renderWithDeps(<NewGamePage />);
    expect(pressed()).toEqual(['Oscuro']);
  });

  it.each(['system', 'blue'])('leaves data-theme absent for a saved %s', (value) => {
    localStorage.setItem(THEME_KEY, value);
    runInlineScript();
    expect(dataTheme()).toBeNull();
  });
});

describe('VC-604: storage that fails', () => {
  it.each([
    ['is missing', () => null],
    ['throws on read', () => ({ ...localStorage, getItem: fail })],
    ['holds blue', () => ({ ...localStorage, getItem: () => 'blue' })],
  ])('counts as Sistema when it %s', (_, storage) => {
    renderWithDeps(<NewGamePage />, { storage });

    expect(pressed()).toEqual(['Sistema']);
  });

  it('does not crash the inline script', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail);

    expect(runInlineScript).not.toThrow();
    expect(dataTheme()).toBeNull();
    vi.restoreAllMocks();
  });

  it('applies a choice it cannot write, and keeps showing it on the next page', async () => {
    const storage = () => ({ ...localStorage, getItem: () => null, setItem: fail });
    const first = renderWithDeps(<NewGamePage />, { storage });

    await user.click(option('Oscuro'));
    expect(dataTheme()).toBe('dark');
    expect(pressed()).toEqual(['Oscuro']);

    first.unmount();
    renderWithDeps(<NewGamePage />, { storage });
    expect(pressed()).toEqual(['Oscuro']);
    expect(readTheme(storage())).toBe('dark');
  });
});

describe('VC-619: the theme key and the slot', () => {
  it('keeps the theme when the slot is removed', async () => {
    const view = renderWithDeps(<NewGamePage />);
    await user.click(option('Oscuro'));
    view.unmount();

    await loadGame(404);

    expect(screen.getByText('Esta partida ya no existe.')).toBeTruthy();
    expect(localStorage.getItem(SLOT_KEY)).toBeNull();
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(pressed()).toEqual(['Oscuro']);
  });
});
