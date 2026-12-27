import { startTransition, useEffect, useState, type RefObject } from 'react';

const MAX_REMEMBERED_GRIDS = 200;

interface Card {
  height: number;
  onScreen: boolean;
}

interface GridMemory {
  cards: Card[];
  entry: string;
  viewport: number;
}

const memory = new Map<string, GridMemory>();

function currentEntryKey(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as { navigation?: { currentEntry?: { key: string } | null } }).navigation?.currentEntry?.key;
}

function recallHeights(key: string): (number | undefined)[] | null {
  const grid = memory.get(key);
  if (!grid || grid.viewport !== window.innerWidth || grid.entry !== currentEntryKey()) return null;
  if (!grid.cards.some((card) => card?.onScreen)) return null;
  return grid.cards.map((card) => (card && !card.onScreen ? card.height : undefined));
}

function remember(key: string, entries: IntersectionObserverEntry[], slots: Element[]) {
  const entry = currentEntryKey();
  if (!entry) return;
  const cards = [...(memory.get(key)?.cards ?? [])];
  entries.forEach(({ target, isIntersecting, boundingClientRect: { height } }) => {
    if (height > 0) cards[slots.indexOf(target)] = { height, onScreen: isIntersecting };
  });
  memory.delete(key);
  memory.set(key, { cards, entry, viewport: window.innerWidth });
  if (memory.size > MAX_REMEMBERED_GRIDS) memory.delete(memory.keys().next().value as string);
}

export function useOffScreenCards(ref: RefObject<HTMLElement | null>, key: string, active = true) {
  const [heights, setHeights] = useState(() => recallHeights(key));

  useEffect(() => {
    if (!heights) return;
    const frame = requestAnimationFrame(() => startTransition(() => setHeights(null)));
    return () => cancelAnimationFrame(frame);
  }, [heights]);

  useEffect(() => {
    const grid = ref.current;
    if (!grid || !active || typeof IntersectionObserver === 'undefined') return;
    const slots = [...grid.children];
    const observer = new IntersectionObserver((entries) => remember(key, entries, slots));
    slots.forEach((slot) => observer.observe(slot));
    return () => observer.disconnect();
  }, [ref, key, active]);

  return heights;
}
