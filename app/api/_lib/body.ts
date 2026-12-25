import { InvalidRequest } from '@/src/service/errors';
import { RequestError } from './errors';

/** The largest accepted request body, in received bytes. */
export const MAX_BODY_BYTES = 16_384;

/**
 * The body as a JSON object. Checked in order: media type `application/json` (parameters allowed),
 * size (`Content-Length` is not trusted), then strict UTF-8 JSON holding an object.
 */
export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const mediaType = (request.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (mediaType !== 'application/json') throw new InvalidRequest('body');

  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_BODY_BYTES) throw new RequestError('payload_too_large');

  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new InvalidRequest('body');
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new InvalidRequest('body');
  }
  return value as Record<string, unknown>;
}
