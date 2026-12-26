import { defaultDeps } from '../../_lib/default-deps';
import { type GameRouteContext, getGameHandler } from '../../_lib/handlers';

export const dynamic = 'force-dynamic';

export function GET(request: Request, context: GameRouteContext) {
  return getGameHandler(request, context, defaultDeps);
}
