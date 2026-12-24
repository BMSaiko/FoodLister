'use client';

import React, { useEffect, useRef } from 'react';

interface RevealProps {
  delay?: number;
  children: React.ReactNode;
}

export default function Reveal({ delay = 0, children }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const show = () => element.setAttribute('data-revealed', '');
    if (typeof IntersectionObserver === 'undefined') return show();
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        show();
        observer.disconnect();
      },
      { threshold: 0.1 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="reveal" style={{ animationDelay: `${delay}s` }}>
      {children}
    </div>
  );
}
