'use client';

import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

function Entrance({ animate, children }: { animate: boolean; children: ReactNode }) {
  const [entering] = useState(animate);
  return <div className={entering ? 'page-enter' : undefined}>{children}</div>;
}

export default function PageEntrance({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [initialPath] = useState(pathname);
  const [hasNavigated, setHasNavigated] = useState(false);
  const animate = hasNavigated || pathname !== initialPath;
  if (animate && !hasNavigated) setHasNavigated(true);
  return (
    <Entrance key={pathname} animate={animate}>
      {children}
    </Entrance>
  );
}