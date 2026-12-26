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

export interface ActionErrorInfo {
  kind: ActionErrorKind;
  status?: number;
  messageKey: string;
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
  messageKey: string,
  retryable: boolean,
  signIn = false,
  status?: number,
): ActionErrorInfo => ({ kind, status, messageKey, retryable, signIn });

export function classifyActionError(error: unknown): ActionErrorInfo {
  if (error instanceof ActionTimeoutError) {
    return info('timeout', 'O pedido demorou demasiado tempo. Tenta de novo.', true);
  }
  if (error instanceof HttpError) {
    switch (error.status) {
      case 401:
        return info('unauthorized', 'Sessão expirada. Entra de novo para continuar.', false, true, 401);
      case 403:
        return info('forbidden', 'Não tens permissão para esta ação.', false, false, 403);
      case 404:
        return info('notFound', 'Não encontrámos isto. Pode já ter sido removido.', false, false, 404);
      case 409:
        return info('conflict', 'Esta ação já tinha sido feita.', false, false, 409);
      case 429:
        return info('rateLimited', 'Demasiados pedidos. Tenta mais tarde.', true, false, 429);
      default:
        if (error.status >= 500) {
          return info('server', 'Ocorreu um erro no servidor. Tenta de novo.', true, false, error.status);
        }
        return info('unknown', 'Não deu para concluir a ação. Tenta de novo.', true, false, error.status);
    }
  }
  if (error instanceof Error && error.message === REQUEST_TIMEOUT_MESSAGE) {
    return info('timeout', 'O pedido demorou demasiado tempo. Tenta de novo.', true);
  }
  if (error instanceof TypeError) {
    return info('network', 'Sem ligação. Verifica a tua rede e tenta de novo.', true);
  }
  return info('unknown', 'Não deu para concluir a ação. Tenta de novo.', true);
}