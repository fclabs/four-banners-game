// The new-game page: VC-501, VC-502 (all but the replay), VC-503, VC-504 and VC-529 (create part).
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COPY } from '@/app/_client/copy';
import { takeKeptUpdate } from '@/app/_client/kept-update';
import { NewGamePage } from '@/app/_client/new-game-page';
import { readSlot, SLOT_KEY } from '@/app/_client/slot';
import { type Failure, inProcessApi } from './support/in-process-api';
import { renderWithDeps, useFakeClock } from './support/render';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

let user: ReturnType<typeof useFakeClock>;

beforeEach(() => {
  user = useFakeClock();
  takeKeptUpdate('');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const nameField = () => screen.getByLabelText<HTMLInputElement>('Tu nombre');
const rivals = () => screen.getByLabelText<HTMLSelectElement>('Rivales');
const play = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Jugar' });
const continueLink = () => screen.queryByRole('link', { name: 'Continuar partida' });

function fail(): never {
  throw new DOMException('denied', 'SecurityError');
}

async function fillAndPlay(name = 'Ana', count = '2') {
  await user.type(nameField(), name);
  await user.selectOptions(rivals(), count);
  await user.click(play());
}

describe('VC-501: the form', () => {
  it('shows title, name, 3 rivals of 1 to 5, a disabled Jugar and the rules button', async () => {
    renderWithDeps(<NewGamePage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Four Banners' })).toBeTruthy();
    expect(nameField().maxLength).toBe(40);
    expect(rivals().value).toBe('3');
    expect([...rivals().options].map((option) => option.value)).toEqual(['1', '2', '3', '4', '5']);
    expect(play().disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Cómo se juega' })).toBeTruthy();

    await user.type(nameField(), '   ');
    expect(play().disabled).toBe(true);
    await user.clear(nameField());
    await user.type(nameField(), 'Ana');
    expect(play().disabled).toBe(false);
  });
});

describe('VC-502: creating a game', () => {
  it('posts once, writes the slot, keeps the update and opens the game', async () => {
    const { api, navigated } = renderWithDeps(<NewGamePage />);
    await user.type(nameField(), ' Ana ');
    await user.selectOptions(rivals(), '2');

    await user.dblClick(play());
    await waitFor(() => expect(navigated).toHaveLength(1));

    expect(api.calls.map(({ method, path }) => `${method} ${path}`)).toEqual(['POST /api/games']);
    expect(api.calls[0]!.body).toEqual({ humanName: 'Ana', aiCount: 2, length: 'full' });
    const slot = readSlot(localStorage)!;
    expect(slot.finished).toBe(false);
    expect(slot.seatToken).not.toBe('');
    expect(navigated).toEqual([`/game/${slot.gameId}`]);
    const update = takeKeptUpdate(slot.gameId);
    expect(update?.view.gameId).toBe(slot.gameId);
    expect(update?.events.map((event) => event.type)).toContain('game-started');
    // Used once.
    expect(takeKeptUpdate(slot.gameId)).toBeNull();
  });

  it('keeps Jugar disabled while the request is in flight', async () => {
    const api = inProcessApi();
    api.failNext('hang');
    renderWithDeps(<NewGamePage />, { api });

    await fillAndPlay();

    expect(play().disabled).toBe(true);
    expect(api.calls).toHaveLength(1);
  });

  it('does not hand the update to another game', async () => {
    const { navigated } = renderWithDeps(<NewGamePage />);
    await fillAndPlay();
    await waitFor(() => expect(navigated).toHaveLength(1));

    expect(takeKeptUpdate('another')).toBeNull();
    expect(takeKeptUpdate(readSlot(localStorage)!.gameId)).toBeNull();
  });
});

describe('VC-503: a failed create', () => {
  const INVALID = 'Revisá el nombre y la cantidad de rivales.';
  const FAILED = 'No pudimos crear la partida. Probá de nuevo.';

  it.each<[string, Failure, string]>([
    ['400', { status: 400 }, INVALID],
    ['500', { status: 500 }, FAILED],
    ['a network error', 'reject-before', FAILED],
    ['201 with a wrong shape', { status: 201, body: { gameId: 'x' } }, FAILED],
  ])('on %s shows its alert, keeps the form and writes no slot', async (_, failure, message) => {
    const api = inProcessApi();
    api.failNext(failure);
    const { navigated } = renderWithDeps(<NewGamePage />, { api });

    await fillAndPlay();

    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(nameField().value).toBe('Ana');
    expect(rivals().value).toBe('2');
    expect(play().disabled).toBe(false);
    expect(localStorage.getItem(SLOT_KEY)).toBeNull();
    expect(navigated).toEqual([]);

    // Another press tries again and clears the alert.
    await user.click(play());
    await waitFor(() => expect(navigated).toHaveLength(1));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('VC-504: continuing', () => {
  const slot = { gameId: 'abc', seatToken: 'token', finished: false };

  it('links to an unfinished game', () => {
    localStorage.setItem(SLOT_KEY, JSON.stringify(slot));

    renderWithDeps(<NewGamePage />);

    expect(continueLink()?.getAttribute('href')).toBe('/game/abc');
  });

  it.each([
    ['a finished game', JSON.stringify({ ...slot, finished: true })],
    ['no slot', null],
    ['a wrong shape', '{"gameId":1}'],
  ])('shows no link with %s', (_, raw) => {
    if (raw !== null) localStorage.setItem(SLOT_KEY, raw);

    renderWithDeps(<NewGamePage />);

    expect(continueLink()).toBeNull();
  });
});

describe('VC-529: failing storage', () => {
  it('works when reading throws', () => {
    renderWithDeps(<NewGamePage />, {
      storage: () => ({ ...localStorage, getItem: fail }),
    });

    expect(continueLink()).toBeNull();
    expect(nameField()).toBeTruthy();
  });

  it.each([
    ['writing throws', () => ({ ...localStorage, getItem: () => null, setItem: fail })],
    ['there is none', () => null],
  ])('says it cannot save the game when %s', async (_, storage) => {
    const { navigated } = renderWithDeps(<NewGamePage />, { storage });

    await fillAndPlay();

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Tu navegador no permite guardar la partida.',
    );
    expect(navigated).toEqual([]);
    expect(play().disabled).toBe(false);
  });
});

describe('the browser deps', () => {
  it('create through window.fetch and navigate with the router', async () => {
    const api = inProcessApi();
    vi.spyOn(window, 'fetch').mockImplementation((url, init) => api.fetch(String(url), init));
    render(<NewGamePage />);

    await fillAndPlay();

    await waitFor(() => expect(router.push).toHaveBeenCalledTimes(1));
    expect(router.push).toHaveBeenCalledWith(`/game/${readSlot(localStorage)!.gameId}`);
    expect(screen.getByRole('button', { name: COPY.rules.button })).toBeTruthy();
  });
});
