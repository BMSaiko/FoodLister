'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { useLanguage } from '@/contexts';
import ErrorState from './ErrorState';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  pageName?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

const ErrorFallback = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useLanguage();
  return (
    <ErrorState
      title={t('Algo correu mal')}
      description={t('Ocorreu um erro inesperado. Tenta de novo.')}
      onRetry={onRetry}
      backHref="/"
      backLabel={t('Página inicial')}
    />
  );
};

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[${this.props.pageName || 'Unknown'}] ErrorBoundary caught:`, error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return <ErrorFallback onRetry={this.handleReset} />;
    }

    return this.props.children;
  }
}

export default ErrorBoundary;