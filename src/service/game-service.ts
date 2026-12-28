// Creates, reads and plays games. All game data goes through the state manager; time and secrets
// come from the dependencies. Checks run in a fixed order, and the first failure wins: game id and
// arguments, game exists, token, game supported, version, move.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { ENGINE_VERSION, type GameLength } from '@/src/domain/rules';
import type { GameEvent, PlayerUpdate, SeatInfo } from '@/src/domain/types';
import { createGame, IllegalMoveError, legalMoves } from '@/src/engine';
import { DEFAULT_STRATEGY, STRATEGY_NAMES } from '@/src/players';
import { CommitConflictError, GameNotFoundError } from '@/src/state/errors';
import type { GameStateManager } from '@/src/state/game-state-manager';
import { GAME_ID_PATTERN, MAX_COMMIT_VERSION } from '@/src/state/keys';
import type { Commit, GameMeta } from '@/src/state/schemas';
import { CorruptObjectError } from '@/src/storage/object-store';
import { playTurn, runAiLoop, type Progress } from './ai-loop';
import { pickAiNames } from './ai-names';
import {
  GameNotFound,
  GameUnsupported,
  IllegalMove,
  InvalidRequest,
  NotYourTurn,
  Unauthorized,
  VersionConflict,
} from './errors';
import { HUMAN_SEAT, playerViewFor } from './player-view';

export interface GameServiceDeps {
  state: GameStateManager;
  /** Default: the system clock. */
  now?: () => Date;
  /** The source of game ids, seeds and seat tokens. Default: `node:crypto`. */
  randomBytes?: (size: number) => Uint8Array;
}

export interface CreateGameRequest {
  humanName: string;
  aiCount: number;
  /** Default: `full`. */
  length?: GameLength | undefined;
}

export interface CreateGameResult {
  gameId: string;
  /** Returned here and nowhere else: only its hash is stored. */
  seatToken: string;
  update: PlayerUpdate;
}

export interface SubmitMoveRequest {
  version: number;
  moveId: string;
  clientRequestId: string;
}

const MAX_HUMAN_NAME = 40;
const MIN_AI_COUNT = 1;
const MAX_AI_COUNT = 5;
const MAX_MOVE_ID = 32;
const MAX_CLIENT_REQUEST_ID = 128;

const GAME_ID_BYTES = 16;
const SEED_BYTES = 32;
const SEAT_TOKEN_BYTES = 32;

const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

/** Lowercase RFC 4648 base32 without padding. */
function base32(bytes: Uint8Array): string {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = ((buffer << 8) | byte) & 0xfff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += BASE32_ALPHABET[(buffer >>> bits) & 31];
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(buffer << (5 - bits)) & 31];
  return out;
}

function tokenDigest(seatToken: string): Buffer {
  return createHash('sha256').update(seatToken, 'utf8').digest();
}

function isIntegerIn(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isStringOfLength(value: string, min: number, max: number): boolean {
  return typeof value === 'string' && value.length >= min && value.length <= max;
}

function isSupported(meta: GameMeta): boolean {
  return (
    meta.engineVersion === ENGINE_VERSION &&
    meta.seats.every(
      ({ kind, strategy }) =>
        kind !== 'ai' || (strategy !== null && STRATEGY_NAMES.includes(strategy)),
    )
  );
}

function toUpdate(commit: Commit, events: GameEvent[]): PlayerUpdate {
  return {
    version: commit.version,
    events,
    view: playerViewFor(commit.state),
    legalMoves: legalMoves(commit.state, HUMAN_SEAT),
  };
}

export class GameService {
  readonly #state: GameStateManager;
  readonly #now: () => Date;
  readonly #randomBytes: (size: number) => Uint8Array;

  constructor(deps: GameServiceDeps) {
    this.#state = deps.state;
    this.#now = deps.now ?? (() => new Date());
    this.#randomBytes = deps.randomBytes ?? randomBytes;
  }

  /** A new game with the human in seat 0, saved once the AIs before them have played. */
  async createGame({ humanName, aiCount, length }: CreateGameRequest): Promise<CreateGameResult> {
    const name = typeof humanName === 'string' ? humanName.trim() : '';
    if (!isStringOfLength(name, 1, MAX_HUMAN_NAME)) throw new InvalidRequest('humanName');
    if (!isIntegerIn(aiCount, MIN_AI_COUNT, MAX_AI_COUNT)) throw new InvalidRequest('aiCount');

    const gameId = base32(this.#randomBytes(GAME_ID_BYTES));
    const seed = Buffer.from(this.#randomBytes(SEED_BYTES)).toString('hex');
    const seatToken = Buffer.from(this.#randomBytes(SEAT_TOKEN_BYTES)).toString('base64url');

    const seats: SeatInfo[] = [
      { name, kind: 'human', strategy: null },
      ...pickAiNames(seed, aiCount, name).map((aiName): SeatInfo => ({
        name: aiName,
        kind: 'ai',
        strategy: DEFAULT_STRATEGY,
      })),
    ];
    const start = createGame({ gameId, seats, seed, ...(length && { length }) });
    const progress = runAiLoop({ ...start, history: [], moves: [] });
    const at = this.#now().toISOString();
    const commit = await this.#state.create(
      {
        schemaVersion: 1,
        gameId,
        engineVersion: ENGINE_VERSION,
        createdAt: at,
        seats,
        seatTokenHashes: seats.map(({ kind }) =>
          kind === 'human' ? tokenDigest(seatToken).toString('hex') : null,
        ),
      },
      { version: 0, at, clientRequestId: null, ...progress },
    );
    return { gameId, seatToken, update: toUpdate(commit, commit.events) };
  }

  /** The latest update, with the events after version `since`, or none without it. */
  async getUpdate(gameId: string, seatToken: string, since?: number): Promise<PlayerUpdate> {
    this.#checkCredentials(gameId, seatToken);
    if (since !== undefined && !isIntegerIn(since, 0, MAX_COMMIT_VERSION)) {
      throw new InvalidRequest('since');
    }
    const latest = await this.#open(gameId, seatToken);
    if (since === undefined) return toUpdate(latest, []);
    if (since > latest.version) throw new InvalidRequest('since');
    return toUpdate(latest, await this.#eventsAfter(since, latest));
  }

  /**
   * Plays the human's move and the AIs' replies as one new version. A repeat of a request that was
   * already saved gets the saved result.
   */
  async submitMove(
    gameId: string,
    seatToken: string,
    { version, moveId, clientRequestId }: SubmitMoveRequest,
  ): Promise<PlayerUpdate> {
    this.#checkCredentials(gameId, seatToken);
    if (!isIntegerIn(version, 0, MAX_COMMIT_VERSION - 1)) throw new InvalidRequest('version');
    if (!isStringOfLength(moveId, 1, MAX_MOVE_ID)) throw new InvalidRequest('moveId');
    if (!isStringOfLength(clientRequestId, 1, MAX_CLIENT_REQUEST_ID)) {
      throw new InvalidRequest('clientRequestId');
    }
    const latest = await this.#open(gameId, seatToken);
    if (version !== latest.version) {
      return this.#answerStale(latest, version, clientRequestId);
    }

    const progress = runAiLoop(this.#playHuman(latest, moveId));
    let commit: Commit;
    try {
      commit = await this.#state.commit(gameId, {
        version: version + 1,
        at: this.#now().toISOString(),
        clientRequestId,
        ...progress,
      });
    } catch (error) {
      if (!(error instanceof CommitConflictError)) throw error;
      // Another request saved this version first.
      return this.#answerStale(await this.#state.loadLatest(gameId), version, clientRequestId);
    }
    return toUpdate(commit, commit.events);
  }

  #checkCredentials(gameId: string, seatToken: string): void {
    if (!GAME_ID_PATTERN.test(gameId)) throw new GameNotFound(gameId);
    if (typeof seatToken !== 'string' || seatToken === '') throw new Unauthorized();
  }

  /**
   * The latest commit of a game the token may use. A commit that does not parse is reported only
   * after the token and support checks, which need `meta.json` alone: another engine version may
   * have saved commits of another shape.
   */
  async #open(gameId: string, seatToken: string): Promise<Commit> {
    let meta: GameMeta;
    let latest: Commit | CorruptObjectError;
    try {
      meta = await this.#state.loadMeta(gameId);
      latest = await this.#state.loadLatest(gameId).catch((error: unknown) => {
        if (error instanceof CorruptObjectError) return error;
        throw error;
      });
    } catch (error) {
      if (error instanceof GameNotFoundError) throw new GameNotFound(gameId);
      throw error;
    }
    const hash = meta.seatTokenHashes[HUMAN_SEAT];
    if (!hash || !timingSafeEqual(tokenDigest(seatToken), Buffer.from(hash, 'hex'))) {
      throw new Unauthorized();
    }
    if (!isSupported(meta)) throw new GameUnsupported(gameId);
    if (latest instanceof CorruptObjectError) throw latest;
    return latest;
  }

  /**
   * For a version that is not the latest: the saved result when the next version came from this
   * request, otherwise `VersionConflict`.
   */
  async #answerStale(
    latest: Commit,
    version: number,
    clientRequestId: string,
  ): Promise<PlayerUpdate> {
    const { gameId } = latest.state;
    if (version < latest.version) {
      const next = await this.#state.load(gameId, version + 1);
      if (next.clientRequestId === clientRequestId) return toUpdate(next, next.events);
    }
    throw new VersionConflict(toUpdate(latest, await this.#eventsAfter(version, latest)));
  }

  #playHuman({ state, history }: Commit, moveId: string): Progress {
    try {
      return playTurn({ state, history, events: [], moves: [] }, HUMAN_SEAT, moveId);
    } catch (error) {
      if (!(error instanceof IllegalMoveError)) throw error;
      if (error.reason === 'not-your-turn') throw new NotYourTurn();
      throw new IllegalMove();
    }
  }

  /** The events of versions `since + 1` to the latest, in order. */
  async #eventsAfter(since: number, latest: Commit): Promise<GameEvent[]> {
    if (since >= latest.version) return [];
    const events: GameEvent[] = [];
    for (let version = since + 1; version < latest.version; version++) {
      events.push(...(await this.#state.load(latest.state.gameId, version)).events);
    }
    return [...events, ...latest.events];
  }
}
