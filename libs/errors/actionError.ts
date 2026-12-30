import { HttpError } from '@/libs/query/fetcher';

export type ActionErrorKind =
  | 'network'
  | 'timeout'
  | 'unauthorized'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'rateLimited'
  | 'server'
  | 'unknown';

export const ACTION_ERROR_MESSAGES: Record<ActionErrorKind, string> = {
  network: 'Sem ligação. Verifica a tua rede e tenta de novo.',
  timeout: 'O pedido demorou demasiado tempo. Tenta de novo.',
  unauthorized: 'Sessão expirada. Entra de novo para continuar.',
  forbidden: 'Não tens permissão para esta ação.',
  notFound: 'Não encontrámos isto. Pode já ter sido removido.',
  conflict: 'Esta ação já tinha sido feita.',
  rateLimited: 'Demasiados pedidos. Tenta mais tarde.',
  server: 'Ocorreu um erro no servidor. Tenta de novo.',
  unknown: 'Não deu para concluir a ação. Tenta de novo.',
};

export interface ActionErrorInfo {
  kind: ActionErrorKind;
  status?: number;
  retryable: boolean;
  signIn: boolean;
}

export class ActionTimeoutError extends Error {
  constructor(message = 'Request timeout') {
    super(message);
    this.name = 'ActionTimeoutError';
  }
}

const REQUEST_TIMEOUT_MESSAGE = 'Request timeout';

const info = (
  kind: ActionErrorKind,
  retryable: boolean,
  signIn = false,
  status?: number,
): ActionErrorInfo => ({ kind, status, retryable, signIn });

export function classifyActionError(error: unknown): ActionErrorInfo {
  if (error instanceof ActionTimeoutError) {
    return info('timeout', true);
  }
  if (error instanceof HttpError) {
    switch (error.status) {
      case 401:
        return info('unauthorized', false, true, 401);
      case 403:
        return info('forbidden', false, false, 403);
      case 404:
        return info('notFound', false, false, 404);
      case 409:
        return info('conflict', false, false, 409);
      case 429:
        return info('rateLimited', true, false, 429);
      default:
        if (error.status >= 500) {
          return info('server', true, false, error.status);
        }
        return info('unknown', true, false, error.status);
    }
  }
  if (error instanceof Error && error.message === REQUEST_TIMEOUT_MESSAGE) {
    return info('timeout', true);
  }
  if (error instanceof TypeError) {
    return info('network', true);
  }
  return info('unknown', true);
}