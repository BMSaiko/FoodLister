'use client';

import React, { type ReactNode } from 'react';
import { AnimatePresence, LazyMotion, domAnimation } from 'motion/react';
import { NavigationProvider, useNavigation } from '@/contexts/NavigationContext';
import PageLoader from './PageLoader';

function NavigationProgress() {
  const { pendingPath } = useNavigation();
  return <AnimatePresence>{pendingPath && <PageLoader key="navigation" variant="bar" />}</AnimatePresence>;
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
