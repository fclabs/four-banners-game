// The logic of the three routes: check the request, call one service method, answer. A failure is
// thrown and `withRequestLog` maps it. The order of the checks decides which fault is reported.
import { InvalidRequest } from '@/src/service/errors';
import type { GameService } from '@/src/service/game-service';
import { assertGameIdFormat, parseBearer } from './auth';
import { readJsonBody } from './body';
import { type LogDeps, withRequestLog } from './log';
import { CreateGameBodySchema, parseBody, parseSince, SubmitMoveBodySchema } from './schemas';

export interface HandlerDeps extends LogDeps {
  getService: () => GameService;
}

/** The context Next.js gives an `[id]` route. */
export interface GameRouteContext {
  params: Promise<{ id: string }>;
}

/** `POST /api/games` */
export function createGameHandler(request: Request, deps: HandlerDeps): Promise<Response> {
  return withRequestLog('POST /api/games', deps, async (fields) => {
    const body = parseBody(CreateGameBodySchema, await readJsonBody(request));
    const { gameId, seatToken, update } = await deps.getService().createGame(body);
    fields.gameId = gameId;
    return { status: 201, body: { gameId, seatToken, update }, update };
  });
}

/** `GET /api/games/{id}[?since=v]` */
export function getGameHandler(
  request: Request,
  context: GameRouteContext,
  deps: HandlerDeps,
): Promise<Response> {
  return withRequestLog('GET /api/games/[id]', deps, async (fields) => {
    const { id } = await context.params;
    assertGameIdFormat(id);
    fields.gameId = id;
    const token = parseBearer(request.headers);
    const since = parseSince(new URL(request.url));
    fields.fromVersion = since ?? null;
    try {
      const update = await deps.getService().getUpdate(id, token, since);
      return { status: 200, body: update, update };
    } catch (error) {
      // A `since` above the latest version is not a valid one to log.
      if (error instanceof InvalidRequest) fields.fromVersion = null;
      throw error;
    }
  });
}

/** `POST /api/games/{id}/moves` */
export function submitMoveHandler(
  request: Request,
  context: GameRouteContext,
  deps: HandlerDeps,
): Promise<Response> {
  return withRequestLog('POST /api/games/[id]/moves', deps, async (fields) => {
    const { id } = await context.params;
    assertGameIdFormat(id);
    fields.gameId = id;
    const token = parseBearer(request.headers);
    const json = await readJsonBody(request);
    // Logged whenever the version itself is valid, whatever else is wrong with the body.
    fields.fromVersion = SubmitMoveBodySchema.shape.version.safeParse(json.version).data ?? null;
    const body = parseBody(SubmitMoveBodySchema, json);
    const update = await deps.getService().submitMove(id, token, body);
    return { status: 200, body: update, update };
  });
}
