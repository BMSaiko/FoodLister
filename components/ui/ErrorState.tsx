'use client';

import React from 'react';
import Link from 'next/link';
import EmptyState, { ToviEmote } from './EmptyState';
import { useLanguage } from '@/contexts';

interface ErrorStateProps {
  title: string;
  description?: string;
  onRetry?: () => void;
  backHref?: string;
  backLabel?: string;
  mascot?: ToviEmote;
  className?: string;
}

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl px-5 min-h-[44px] text-sm font-medium transition-colors';

const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  description,
  onRetry,
  backHref,
  backLabel,
  mascot = 'triste',
  className = '',
}) => {
  const { t } = useLanguage();
  const hasAction = Boolean(onRetry || backHref);
  const action = hasAction ? (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={`${buttonClass} bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]`}
        >
          {t('Tentar de novo')}
        </button>
      )}
      {backHref && (
        <Link
          href={backHref}
          className={`${buttonClass} border border-[var(--gray-200)] text-[var(--foreground)] hover:bg-[var(--background-secondary)]`}
        >
          {backLabel ?? t('Voltar')}
        </Link>
      )}
    </div>
  ) : undefined;

  return (
    <EmptyState
      role="alert"
      mascot={mascot}
      title={title}
      description={description}
      action={action}
      className={className}
    />
  );
};

export default ErrorState;