'use client';

import React, { type ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { usePendingPathRef } from '@/contexts/NavigationContext';
import useAppNavigation from '@/hooks/navigation/useAppNavigation';

type NavLinkProps = Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate'> & { href: string };

function scrollToTop() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
}

export default function NavLink({ href, ...props }: NavLinkProps) {
  const pathname = usePathname();
  const pendingPathRef = usePendingPathRef();
  const { navigate } = useAppNavigation();

  return (
    <Link
      {...props}
      href={href}
      onNavigate={(event) => {
        if (pathname !== href) return;
        event.preventDefault();
        const pendingPath = pendingPathRef.current;
        if (pendingPath && pendingPath !== pathname) navigate(`${pathname}${window.location.search}`);
        else scrollToTop();
      }}
    />
  );
}
