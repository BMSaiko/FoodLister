'use client';

import React, { memo, useCallback, type ComponentProps, type PointerEvent } from 'react';
import { usePathname } from 'next/navigation';
import { usePendingPath, usePressTab, usePressedTab } from '@/contexts/NavigationContext';
import NavLink from './NavLink';

type SectionLinkProps = Omit<ComponentProps<typeof NavLink>, 'className' | 'aria-current' | 'onPointerDown'> & {
  isActive: (pathname: string | null) => boolean;
  className: (active: boolean) => string;
  announceCurrent?: boolean;
  markOnPress?: boolean;
};

const StableNavLink = memo(NavLink);

function startsPlainClick(event: PointerEvent): boolean {
  const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
  return event.isPrimary && event.button === 0 && !modified;
}

export default function SectionLink({
  isActive,
  className,
  announceCurrent = false,
  markOnPress = false,
  ...props
}: SectionLinkProps) {
  const currentPath = usePathname();
  const pendingPath = usePendingPath();
  const pressedTab = usePressedTab();
  const pressTab = usePressTab();
  const { href } = props;
  const current = isActive(pendingPath ?? currentPath);
  const marked = markOnPress && pressedTab ? isActive(pressedTab) : current;

  const markPressed = useCallback(
    (event: PointerEvent) => {
      if (startsPlainClick(event)) pressTab(href);
    },
    [href, pressTab],
  );

  return (
    <StableNavLink
      {...props}
      aria-current={announceCurrent && current ? 'page' : undefined}
      className={className(marked)}
      onPointerDown={markOnPress ? markPressed : undefined}
    />
  );
}
