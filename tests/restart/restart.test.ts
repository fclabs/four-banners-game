// A game survives killing the server: the built app is started on an empty file store, a game is
// played part of the way over HTTP, the whole process group is killed with SIGKILL mid-round, and a
// new server on the same directory finishes it. Also checks move latency. Needs `pnpm build` first.
import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { type AddressInfo, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { PlayerUpdate } from '@/src/domain/types';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NEXT_BIN = createRequire(import.meta.url).resolve('next/dist/bin/next');
const SCHEDULED_LINE = '{"route":"cron/cleanup","message":"cleanup scheduled"}';

const AI_COUNT = 5;
/** Moves of the human in a whole six-player game: 3 to 8 cards over six rounds. */
const HUMAN_MOVES = 33;
const MAX_P95_MS = 500;
const MAX_MS = 2_000;

const START_TIMEOUT_MS = 60_000;
const STOP_TIMEOUT_MS = 10_000;

interface Server {
  child: ChildProcess;
  url: string;
  /** Everything the server has written to stdout and stderr. */
  output: () => string;
}

let dataDir: string;
let server: Server | undefined;

async function freePort(): Promise<number> {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo;
  probe.close();
  await once(probe, 'close');
  return port;
}

/** Signals every process of the server's group; `false` once none is left. */
function signalGroup(child: ChildProcess, signal: NodeJS.Signals | 0): boolean {
  try {
    process.kill(-child.pid!, signal);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false;
    throw error;
  }
}

async function answers(url: string): Promise<boolean> {
  try {
    await (await fetch(url, { signal: AbortSignal.timeout(1_000) })).arrayBuffer();
    return true;
  } catch {
    return false;
  }
}

/** `next start` on a free port over `dataDir`, ready once it answers and has logged the schedule. */
async function startServer(): Promise<Server> {
  const port = await freePort();
  const child = spawn(
    process.execPath,
    [NEXT_BIN, 'start', '-H', '127.0.0.1', '-p', String(port)],
    {
      cwd: ROOT,
      // Its own process group, so that one signal reaches any process `next start` spawns.
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        // The test runner sets `test`, under which the server would schedule no cleanup.
        NODE_ENV: 'production',
        STORAGE_DRIVER: 'file',
        FILE_STORE_DIR: dataDir,
        RETENTION_DAYS: '365',
        LOG_LEVEL: 'info',
      },
    },
  );
  let output = '';
  child.stdout!.on('data', (chunk) => (output += chunk));
  child.stderr!.on('data', (chunk) => (output += chunk));
  server = { child, url: `http://127.0.0.1:${port}`, output: () => output };

  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!((await answers(server.url)) && output.includes(SCHEDULED_LINE))) {
    if (child.exitCode !== null || child.signalCode !== null || Date.now() > deadline) {
      throw new Error(`The server did not start and schedule the cleanup:\n${output}`);
    }
    await sleep(50);
  }
  return server;
}

/** SIGKILL to the whole group, then waits until no process of it is left. */
async function killServer(): Promise<void> {
  if (server === undefined) return;
  const { child, url } = server;
  server = undefined;
  signalGroup(child, 'SIGKILL');
  const deadline = Date.now() + STOP_TIMEOUT_MS;
  while (signalGroup(child, 0)) {
    if (Date.now() > deadline) throw new Error('The server outlived SIGKILL');
    await sleep(20);
  }
  expect(await answers(url)).toBe(false);
}

beforeAll(async () => {
  if (!existsSync(path.join(ROOT, '.next', 'BUILD_ID'))) {
    throw new Error('No production build: run `pnpm build` first');
  }
  dataDir = await mkdtemp(path.join(tmpdir(), 'four-banners-restart-'));
});

afterAll(async () => {
  try {
    await killServer();
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('a game survives a killed server and is played to the end', async () => {
  const moveMs: number[] = [];
  let { url } = await startServer();

  const created = await fetch(`${url}/api/games`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ humanName: 'Ana', aiCount: AI_COUNT }),
  });
  expect(created.status).toBe(201);
  const game = (await created.json()) as {
    gameId: string;
    seatToken: string;
    update: PlayerUpdate;
  };
  const authorization = `Bearer ${game.seatToken}`;
  let update = game.update;

  async function get(query = ''): Promise<string> {
    const response = await fetch(`${url}/api/games/${game.gameId}${query}`, {
      headers: { authorization },
    });
    expect(response.status).toBe(200);
    return response.text();
  }

  /** Places the first legal card, timed from the request to the whole response. */
  async function move(): Promise<void> {
    const body = JSON.stringify({
      version: update.version,
      moveId: update.legalMoves[0]!.id,
      clientRequestId: `move-${update.version}`,
    });
    const start = performance.now();
    const response = await fetch(`${url}/api/games/${game.gameId}/moves`, {
      method: 'POST',
      headers: { authorization, 'content-type': 'application/json' },
      body,
    });
    const text = await response.text();
    moveMs.push(performance.now() - start);
    expect(response.status, text).toBe(200);
    const next = JSON.parse(text) as PlayerUpdate;
    expect(next.version).toBe(update.version + 1);
    update = next;
  }

  // Part of the game: into the second round, with a card of the human on the table.
  while (!(update.view.round === 2 && update.view.placements.some(({ seat }) => seat === 0))) {
    expect(update.view.round).toBeLessThanOrEqual(2);
    await move();
  }
  expect(update.view.hand.length).toBeGreaterThan(0);
  const before = await get();
  const historyBefore = await get('?since=0');

  await killServer();
  ({ url } = await startServer());

  expect(await get()).toBe(before);
  expect(await get('?since=0')).toBe(historyBefore);

  while (update.view.phase !== 'game-over') {
    expect(moveMs.length).toBeLessThan(HUMAN_MOVES);
    await move();
  }
  expect(update.legalMoves).toEqual([]);
  expect(update.view.finalRanking).toHaveLength(AI_COUNT + 1);
  expect(moveMs).toHaveLength(HUMAN_MOVES);

  const sorted = [...moveMs].sort((a, b) => a - b);
  // Nearest rank: the smallest duration that at least 95 % of the requests do not exceed.
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1]!;
  const max = sorted.at(-1)!;
  console.log(
    `${sorted.length} move requests: p95 ${p95.toFixed(1)} ms, maximum ${max.toFixed(1)} ms`,
  );
  expect(p95).toBeLessThanOrEqual(MAX_P95_MS);
  expect(max).toBeLessThanOrEqual(MAX_MS);
});
