'use client';

import { usePathname } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';

function Entrance({ animate, children }: { animate: boolean; children: ReactNode }) {
  const [entering] = useState(animate);
  return <div className={entering ? 'page-enter' : undefined}>{children}</div>;
}

export default function PageEntrance({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const firstRender = useRef(true);
  const animate = !firstRender.current;
  firstRender.current = false;
  return (
    <Entrance key={pathname} animate={animate}>
      {children}
    </Entrance>
  );
}