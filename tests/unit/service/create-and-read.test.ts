import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { rankScores } from '@/src/engine';
import { AI_NAMES, pickAiNames } from '@/src/service/ai-names';
import { InvalidRequest } from '@/src/service/errors';
import { commitsOf, playOut, saveGame, setup, storedKeys, TOKEN } from './fixtures';

const AI_COUNTS = [1, 2, 3, 4, 5];

describe('createGame', () => {
  it.each(AI_COUNTS)('saves a game against %i AIs at version 0 (VC-401)', async (aiCount) => {
    const game = setup();
    const { gameId, update } = await game.service.createGame({ humanName: 'Ana', aiCount });

    expect(update.version).toBe(0);
    expect(update.view.seats).toHaveLength(aiCount + 1);
    expect(update.view.round).toBe(1);
    expect(update.view.cardsPerPlayer).toBe(3);
    const [commit] = await commitsOf(game, gameId);
    const placed = update.view.pileCounts.map((piles) => piles.reduce((a, b) => a + b, 0));
    expect(update.view.handCounts.map((held, seat) => held + placed[seat]!)).toEqual(
      new Array(aiCount + 1).fill(3),
    );
    expect(update.events).toEqual(commit!.events);
    expect(update.events.map((event) => event.type).slice(0, 2)).toEqual([
      'game-started',
      'round-started',
    ]);
  });

  it('seats the trimmed human first and the default strategy elsewhere (VC-402)', async () => {
    const { service } = setup();
    const { update } = await service.createGame({ humanName: '  Ana  ', aiCount: 5 });

    expect(update.view.seats[0]).toEqual({ name: 'Ana', kind: 'human', strategy: null });
    for (const seat of update.view.seats.slice(1)) {
      expect(seat).toMatchObject({ kind: 'ai', strategy: 'montecarlo-v1' });
    }
  });

  it('names the AIs from the seed, never like the human (VC-403)', () => {
    expect(new Set(AI_NAMES).size).toBe(30);
    for (let i = 0; i < 100; i++) {
      const names = pickAiNames(`seed-${i}`, 5, 'mateo');
      expect(new Set(names).size).toBe(5);
      expect(AI_NAMES).toEqual(expect.arrayContaining(names));
      expect(names).not.toContain('Mateo');
      expect(pickAiNames(`seed-${i}`, 5, 'mateo')).toEqual(names);
    }
  });

  it('takes the names from the seed it draws (VC-403)', async () => {
    const { service } = setup({ randomBytes: (size) => new Uint8Array(size).fill(7) });
    const { update } = await service.createGame({ humanName: 'mateo', aiCount: 5 });

    expect(update.view.seats.slice(1).map((seat) => seat.name)).toEqual(
      pickAiNames('07'.repeat(32), 5, 'mateo'),
    );
  });

  it('has the AIs before the human already placed (VC-404)', async () => {
    let aisMovedFirst = 0;
    for (const aiCount of AI_COUNTS) {
      for (let i = 0; i < 6; i++) {
        const { service } = setup();
        const { update } = await service.createGame({ humanName: 'Ana', aiCount });
        const players = aiCount + 1;
        const before = (players - ((update.view.dealer + 1) % players)) % players;
        aisMovedFirst += before;

        expect(update.view.toAct).toBe(0);
        expect(update.view.placements.map((placement) => placement.seat)).toEqual(
          Array.from({ length: before }, (_, k) => (update.view.dealer + 1 + k) % players),
        );
        expect(update.view.pileCounts.flat().reduce((a, b) => a + b, 0)).toBe(before);
        expect(update.events.filter((event) => event.type === 'card-placed')).toHaveLength(before);
      }
    }
    expect(aisMovedFirst).toBeGreaterThan(0);
  });

  it.each([
    ['', 1, 'humanName'],
    ['   ', 1, 'humanName'],
    ['x'.repeat(41), 1, 'humanName'],
    ['Ana', 0, 'aiCount'],
    ['Ana', 6, 'aiCount'],
    ['Ana', 1.5, 'aiCount'],
  ])('rejects name %j with %j AIs and saves nothing', async (humanName, aiCount, reason) => {
    const game = setup();
    await expect(game.service.createGame({ humanName, aiCount })).rejects.toEqual(
      new InvalidRequest(reason),
    );
    expect(await storedKeys(game)).toEqual([]);
  });

  it('accepts names of 1 and 40 characters', async () => {
    const { service } = setup();
    for (const humanName of ['x', ` ${'x'.repeat(40)} `]) {
      const { update } = await service.createGame({ humanName, aiCount: 1 });
      expect(update.view.seats[0]!.name).toBe(humanName.trim());
    }
  });

  it('stores only the token hash, and never returns the token again (VC-434)', async () => {
    const game = setup();
    const { gameId, seatToken, update } = await game.service.createGame({
      humanName: 'Ana',
      aiCount: 2,
    });
    const updates = await playOut(game, gameId, seatToken, update);
    updates.push(await game.service.getUpdate(gameId, seatToken, 0));

    const meta = await game.state.loadMeta(gameId);
    expect(meta.seatTokenHashes).toEqual([
      createHash('sha256').update(seatToken).digest('hex'),
      null,
      null,
    ]);
    for (const key of await storedKeys(game)) {
      const { body } = (await game.store.get(key))!;
      expect(Buffer.from(body).toString('utf8')).not.toContain(seatToken);
    }
    expect(JSON.stringify(updates)).not.toContain(seatToken);
  });

  it('draws distinct ids, seeds and tokens from the default source (VC-435)', async () => {
    const game = setup();
    const ids = new Set<string>();
    const seeds = new Set<string>();
    const tokens = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const { gameId, seatToken } = await game.service.createGame({
        humanName: 'Ana',
        aiCount: 1,
      });
      const { seed } = (await game.state.load(gameId, 0)).state;
      expect(gameId).toMatch(/^[a-z2-7]{26}$/);
      expect(seed).toMatch(/^[0-9a-f]{64}$/);
      expect(seatToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
      ids.add(gameId);
      seeds.add(seed);
      tokens.add(seatToken);
    }
    expect([ids.size, seeds.size, tokens.size]).toEqual([1000, 1000, 1000]);
  });

  it('encodes the game id as base32', async () => {
    for (const [byte, id] of [
      [0, 'a'.repeat(26)],
      [255, `${'7'.repeat(25)}4`],
    ] as const) {
      const { service } = setup({ randomBytes: (size) => new Uint8Array(size).fill(byte) });
      expect((await service.createGame({ humanName: 'Ana', aiCount: 1 })).gameId).toBe(id);
    }
  });
});

describe('getUpdate', () => {
  async function playedTwice() {
    const game = setup();
    const gameId = await saveGame(game);
    let update = await game.service.getUpdate(gameId, TOKEN);
    for (const clientRequestId of ['one', 'two']) {
      update = await game.service.submitMove(gameId, TOKEN, {
        version: update.version,
        moveId: update.legalMoves[0]!.id,
        clientRequestId,
      });
    }
    return { game, gameId, update };
  }

  it('returns the latest version with no events (VC-405)', async () => {
    const { game, gameId, update } = await playedTwice();

    expect(await game.service.getUpdate(gameId, TOKEN)).toEqual({ ...update, events: [] });
  });

  it('returns the events after every earlier version (VC-406)', async () => {
    const game = setup();
    const { gameId, seatToken, update } = await game.service.createGame({
      humanName: 'Ana',
      aiCount: 3,
    });
    await playOut(game, gameId, seatToken, update);
    const commits = await commitsOf(game, gameId);

    for (let since = 0; since < commits.length; since++) {
      const { events, version } = await game.service.getUpdate(gameId, seatToken, since);
      expect(version).toBe(commits.length - 1);
      expect(events).toEqual(commits.slice(since + 1).flatMap((commit) => commit.events));
    }
  });

  it('rejects a since above the latest version or not a count', async () => {
    const { game, gameId, update } = await playedTwice();

    for (const since of [update.version + 1, -1, 1.5, Number.NaN]) {
      await expect(game.service.getUpdate(gameId, TOKEN, since)).rejects.toEqual(
        new InvalidRequest('since'),
      );
    }
  });

  it('ranks every seat once the game is over, and not before (VC-407)', async () => {
    const game = setup();
    const { gameId, seatToken, update } = await game.service.createGame({
      humanName: 'Ana',
      aiCount: 3,
    });
    const updates = await playOut(game, gameId, seatToken, update);
    const last = await game.service.getUpdate(gameId, seatToken);
    const over = updates.at(-1)!.events.at(-1)!;

    expect(last.view.phase).toBe('game-over');
    expect(last.legalMoves).toEqual([]);
    expect(over.type).toBe('game-over');
    expect(last.view.finalRanking).toEqual(over.type === 'game-over' ? over.ranking : null);
    expect(last.view.finalRanking).toEqual(rankScores(last.view.scores));
    expect(updates.at(-1)!.view.finalRanking).toEqual(last.view.finalRanking);
    for (const earlier of updates.slice(0, -1)) {
      expect(earlier.view).not.toHaveProperty('finalRanking');
    }
  });
});
