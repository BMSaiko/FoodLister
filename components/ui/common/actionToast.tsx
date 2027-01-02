'use client';

import { toast, type ToastOptions } from 'react-toastify';
import { useLanguage } from '@/contexts/LanguageContext';
import { ACTION_ERROR_MESSAGES, type ActionErrorKind } from '@/libs/errors/actionError';

export interface ActionToastContent {
  kind?: ActionErrorKind;
  message?: string;
  retryable: boolean;
  signIn?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
  onDiscard?: () => void;
}

export function ActionToast({ kind, message, retryable, onRetry, retryLabel, onDiscard }: ActionToastContent) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-3">
      <span className="flex-1">{message ?? (kind !== undefined ? t(ACTION_ERROR_MESSAGES[kind]) : '')}</span>
      {retryable && onRetry !== undefined && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white/90 transition-colors hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/30"
        >
          {retryLabel ?? t('Tentar de novo')}
        </button>
      )}
      {onDiscard !== undefined && (
        <button
          type="button"
          onClick={onDiscard}
          className="shrink-0 rounded-full px-4 py-2 text-sm font-medium text-white/60 transition-colors hover:text-white/90 focus:outline-none focus:ring-2 focus:ring-white/30"
        >
          {t('Descartar')}
        </button>
      )}
    </div>
  );
}

export function actionToastId(action: string, resource: string) {
  return `action:${action}:${resource}`;
}

export function showActionToast(toastId: string, content: ActionToastContent) {
  const options: ToastOptions = {
    position: 'top-center',
    autoClose: content.retryable || content.signIn ? false : 8000,
    hideProgressBar: false,
    closeOnClick: true,
    pauseOnHover: true,
    draggable: true,
    className: 'text-sm sm:text-base',
  };
  if (toast.isActive(toastId)) {
    toast.update(toastId, { render: <ActionToast {...content} />, toastId, ...options });
  } else {
    toast(<ActionToast {...content} />, { toastId, ...options });
  }
}

export function dismissActionToast(toastId: string) {
  toast.dismiss(toastId);
}