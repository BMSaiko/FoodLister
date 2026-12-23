'use client';

import React, { memo, type ComponentProps } from 'react';
import { usePathname } from 'next/navigation';
import { usePendingPath } from '@/contexts/NavigationContext';
import NavLink from './NavLink';

type SectionLinkProps = Omit<ComponentProps<typeof NavLink>, 'className' | 'aria-current'> & {
  isActive: (pathname: string | null) => boolean;
  className: (active: boolean) => string;
  announceCurrent?: boolean;
};

const StableNavLink = memo(NavLink);

export default function SectionLink({ isActive, className, announceCurrent = false, ...props }: SectionLinkProps) {
  const currentPath = usePathname();
  const pendingPath = usePendingPath();
  const active = isActive(pendingPath ?? currentPath);

  return (
    <StableNavLink
      {...props}
      aria-current={announceCurrent && active ? 'page' : undefined}
      className={className(active)}
    />
  );
}
