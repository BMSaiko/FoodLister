"use client";

import { useEffect, useRef, useState } from "react";
import RestaurantCard from "@/components/ui/RestaurantCard";
import { RestaurantWithDetails } from "@/libs/types";
import EmptyState from "@/components/ui/EmptyState";
import Link from "next/link";
import Skeleton from "@/components/ui/Skeleton";
import { useOffScreenCards } from "@/hooks/ui/useOffScreenCards";
import { useLanguage } from '@/contexts';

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

interface HiddenChunk {
  key: string;
  height: number;
}

const chunkMemory = new Map<string, ChunkMemory>();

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
    chunkMemory.delete(chunkMemory.keys().next().value as string);
  }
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
  const isHidden = hidden?.key === key;
  const deferredHeights = useOffScreenCards(ref, key, !isHidden);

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
  const { t } = useLanguage();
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
    return searchQuery ? (
      <EmptyState
        mascot="a-pensar"
        title={t('Sem resultados')}
        description={`Não encontramos restaurantes que correspondam a "${searchQuery}".`}
        action={
          <Link href="/restaurants" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/[0.03] border border-white/[0.08] text-[var(--foreground)] font-medium rounded-full hover:bg-white/[0.06] transition-colors">
            {t('Limpar pesquisa')}
          </Link>
        }
      />
    ) : (
      <EmptyState
        title={t('Ainda não há restaurantes')}
        description="Começa a explorar restaurantes para criares a tua coleção."
        action={
          <Link href="/restaurants/create" className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-black font-semibold rounded-full hover:bg-[var(--primary-hover)] transition-colors">
            {t('Criar restaurante')}
          </Link>
        }
      />
    );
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
