"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import RestaurantCard from "@/components/ui/RestaurantCard";
import { RestaurantWithDetails } from "@/libs/types";
import { EmptyState } from "@/components/ui/common/EmptyState";
import Skeleton from "@/components/ui/Skeleton";

interface RestaurantGridProps {
  restaurants: RestaurantWithDetails[];
  searchQuery?: string | null;
  /** pagination: load next page when the sentinel becomes visible */
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

// 12 = mmc(1,2,3,4 colunas): cada bloco acaba sempre numa linha cheia, sem buracos ao mudar o nº de colunas
const CHUNK_SIZE = 12;
const GRID_CLASS = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4";

const MAX_REMEMBERED_CHUNKS = 200;

interface ChunkMemory {
  height: number;
  visible: boolean;
  viewport: number;
}

interface CardMemory {
  height: number;
  onScreen: boolean;
}

interface HiddenChunk {
  key: string;
  height: number;
}

const chunkMemory = new Map<string, ChunkMemory>();
const cardMemory = new Map<string, CardMemory[]>();

const chunkKey = (restaurants: RestaurantWithDetails[]) => restaurants.map(({ id }) => id).join();

function recallChunk(key: string): ChunkMemory | undefined {
  if (typeof window === "undefined") return undefined;
  const memory = chunkMemory.get(key);
  return memory?.viewport === window.innerWidth ? memory : undefined;
}

function rememberChunk(key: string, memory: ChunkMemory) {
  chunkMemory.delete(key);
  chunkMemory.set(key, memory);
  if (chunkMemory.size > MAX_REMEMBERED_CHUNKS) {
    const oldest = chunkMemory.keys().next().value as string;
    chunkMemory.delete(oldest);
    cardMemory.delete(oldest);
  }
}

function recallOffScreenHeights(key: string): (number | undefined)[] | null {
  if (!recallChunk(key)?.visible) return null;
  const cards = cardMemory.get(key);
  if (!cards?.some((card) => card?.onScreen)) return null;
  return cards.map((card) => (card && !card.onScreen ? card.height : undefined));
}

/**
 * Janela de renderização: cada bloco de 12 longe do ecrã troca os cartões por um espaço
 * com a altura medida, mantendo o DOM em poucos blocos (<=~60 cartões).
 */
function GridChunk({ restaurants }: { restaurants: RestaurantWithDetails[] }) {
  const key = chunkKey(restaurants);
  const ref = useRef<HTMLDivElement | null>(null);
  const [hidden, setHidden] = useState<HiddenChunk | null>(() => {
    const memory = recallChunk(key);
    return memory && !memory.visible ? { key, height: memory.height } : null;
  });
  const [deferredHeights, setDeferredHeights] = useState(() => recallOffScreenHeights(key));
  const isHidden = hidden?.key === key;

  useEffect(() => {
    if (!deferredHeights) return;
    const frame = requestAnimationFrame(() => startTransition(() => setDeferredHeights(null)));
    return () => cancelAnimationFrame(frame);
  }, [deferredHeights]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const { boundingClientRect: { height }, isIntersecting } = entries[entries.length - 1];
        if (height === 0) return;
        rememberChunk(key, { height, visible: isIntersecting, viewport: window.innerWidth });
        setHidden((current) => {
          if (isIntersecting) return null;
          return current?.key === key && current.height === height ? current : { key, height };
        });
      },
      { rootMargin: "800px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [key]);

  useEffect(() => {
    const el = ref.current;
    if (!el || isHidden || typeof IntersectionObserver === "undefined") return;
    const slots = [...el.children];
    const observer = new IntersectionObserver((entries) => {
      const cards = [...(cardMemory.get(key) ?? [])];
      entries.forEach(({ target, isIntersecting, boundingClientRect: { height } }) => {
        if (height > 0) cards[slots.indexOf(target)] = { height, onScreen: isIntersecting };
      });
      cardMemory.set(key, cards);
    });
    slots.forEach((slot) => observer.observe(slot));
    return () => observer.disconnect();
  }, [key, isHidden]);

  if (isHidden) {
    return <div ref={ref} aria-hidden="true" style={{ height: hidden.height }} />;
  }
  return (
    <div ref={ref} className={GRID_CLASS}>
      {restaurants.map((restaurant, index) => {
        const deferredHeight = deferredHeights?.[index];
        return (
          <div key={restaurant.id} className="h-full" style={deferredHeight ? { height: deferredHeight } : undefined}>
            {!deferredHeight && <RestaurantCard restaurant={restaurant} />}
          </div>
        );
      })}
    </div>
  );
}

export function RestaurantGrid({
  restaurants,
  searchQuery,
  hasMore,
  loadingMore,
  onLoadMore,
}: RestaurantGridProps) {
  // ponytail: IntersectionObserver sentinel at the end drives server pagination
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || !onLoadMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].isIntersecting) onLoadMore();
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore]);

  if (!restaurants || restaurants.length === 0) {
    return <EmptyState searchQuery={searchQuery || null} />;
  }

  const chunks: RestaurantWithDetails[][] = [];
  for (let i = 0; i < restaurants.length; i += CHUNK_SIZE) chunks.push(restaurants.slice(i, i + CHUNK_SIZE));

  return (
    <>
      <div className="space-y-4">
        {chunks.map((chunk) => (
          <GridChunk key={chunk[0].id} restaurants={chunk} />
        ))}
      </div>
      {hasMore && (
        <div ref={sentinelRef} aria-hidden="true" className="h-2" />
      )}
      {loadingMore && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mt-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} variant="restaurant-card" />
          ))}
        </div>
      )}
    </>
  );
}
