'use client';

import React, { type ReactNode } from 'react';
import { LazyMotion, domAnimation } from 'motion/react';
import { NavigationProvider, usePendingPath } from '@/contexts/NavigationContext';
import PageLoader from './PageLoader';

function NavigationProgress() {
  const pendingPath = usePendingPath();
  return pendingPath ? <PageLoader variant="bar" /> : null;
}

export default function LoadingProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation}>
      <NavigationProvider>
        {children}
        <NavigationProgress />
      </NavigationProvider>
    </LazyMotion>
  );
}
