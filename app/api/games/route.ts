import { defaultDeps } from '../_lib/default-deps';
import { createGameHandler } from '../_lib/handlers';

export const dynamic = 'force-dynamic';

export function POST(request: Request) {
  return createGameHandler(request, defaultDeps);
}
