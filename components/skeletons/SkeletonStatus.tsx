import React from 'react';

interface SkeletonStatusProps {
  text?: string;
  className?: string;
  children: React.ReactNode;
}

export default function SkeletonStatus({ text = 'A carregar...', className = '', children }: SkeletonStatusProps) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{text}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}