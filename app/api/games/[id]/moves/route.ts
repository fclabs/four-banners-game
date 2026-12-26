import { defaultDeps } from '../../../_lib/default-deps';
import { type GameRouteContext, submitMoveHandler } from '../../../_lib/handlers';

export const dynamic = 'force-dynamic';

export function POST(request: Request, context: GameRouteContext) {
  return submitMoveHandler(request, context, defaultDeps);
}
