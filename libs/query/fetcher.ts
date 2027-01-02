import { connection, type RequestOutcome } from '@/libs/network/connection';
import { withRestaurantsVersion } from '@/utils/restaurantsVersion';

const DEFAULT_TIMEOUT_MS = 10000;
const ACCESS_LOST = new Set([401, 403, 404]);

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message = `HTTP ${status}`) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export const isAccessLost = (error: unknown) => error instanceof HttpError && ACCESS_LOST.has(error.status);

export type JsonRequest = (url: string, options: { signal?: AbortSignal }) => Promise<Response>;

export interface FetchJsonOptions {
  signal?: AbortSignal;
  timeout?: number;
  request?: JsonRequest;
}

export function linkSignal(controller: AbortController, signal?: AbortSignal | null) {
  if (!signal) return () => {};
  const abort = () => controller.abort(signal.reason);
  if (signal.aborted) {
    abort();
    return () => {};
  }
  signal.addEventListener('abort', abort, { once: true });
  return () => signal.removeEventListener('abort', abort);
}

export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  const { signal, timeout = DEFAULT_TIMEOUT_MS, request = fetch } = options;
  const controller = new AbortController();
  const unlink = linkSignal(controller, signal);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);

  const done = connection.track();
  let outcome: RequestOutcome = 'cancelled';

  try {
    const response = await request(withRestaurantsVersion(url), { signal: controller.signal });
    outcome = 'response';
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new HttpError(response.status, typeof body?.error === 'string' ? body.error : undefined);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (timedOut || error instanceof TypeError) outcome = 'network-failure';
    if (timedOut) throw new Error('Request timeout');
    throw error;
  } finally {
    clearTimeout(timer);
    unlink();
    done(outcome);
  }
}
