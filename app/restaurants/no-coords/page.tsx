"use client";

import React from "react";
import Link from "next/link";
import { usePageTitle } from "@/hooks/usePageTitle";
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import Icon from '@/components/ui/icons/Icon';
import { withRestaurantsVersion } from '@/utils/restaurantsVersion';
import { useLanguage } from '@/contexts/LanguageContext';
import { logError } from '@/utils/logger';

interface NoCoordsRestaurant {
  id: string;
  name: string;
    slug?: string | null;
  location: string | null;
  creator_name: string | null;
}

export default function NoCoordsPage() {
  usePageTitle("Sem coordenadas - FoodLister");
  const { t } = useLanguage();
  const [restaurants, setRestaurants] = React.useState<NoCoordsRestaurant[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    fetch(withRestaurantsVersion("/api/restaurants/no-coords"))
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        setRestaurants(data.restaurants || []);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        logError('No-coords load failed', err);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [reloadKey]);

  return (
    <main className="min-h-page bg-[var(--background)]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        <h1 className="text-2xl font-bold text-white/90 mb-2">
          {t("Restaurantes sem coordenadas")}
        </h1>
        <p className="text-sm text-white/40 mb-6">
          {t("Estes restaurantes existem na base de dados mas ainda não têm latitude/longitude. Adicionar coordenadas permite que apareçam no mapa mundial.")}
        </p>

        {loading && (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-white/[0.03] border border-white/[0.06] animate-pulse" />
            ))}
          </div>
        )}

        {error && (
          <ErrorState
            title={t('Não conseguimos carregar os restaurantes')}
            description="Verifica a tua ligação e tenta de novo."
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        )}

        {!loading && !error && restaurants.length === 0 && (
          <EmptyState
            mascot="a-celebrar"
            title={t('Todos os restaurantes têm coordenadas')}
            description="Não há restaurantes por aqui — volta mais tarde."
            action={
              <Link href="/restaurants" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/[0.03] border border-white/[0.08] text-[var(--foreground)] font-medium rounded-full hover:bg-white/[0.06] transition-colors">
                {t('Ver restaurantes')}
              </Link>
            }
          />
        )}

        {!loading && !error && restaurants.length > 0 && (
          <>
            <p className="text-sm text-white/30 mb-4">
              {restaurants.length} {t("restaurante(s) sem coordenadas")}
            </p>
            <ul className="space-y-2">
              {restaurants.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center gap-3 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]"
                >
                  <Icon name="pin-off" className="w-5 h-5 text-amber-400/50 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/restaurants/${r.slug || r.id}`}
                      className="text-sm font-medium text-white/80 hover:text-amber-400 transition-colors"
                    >
                      {r.name}
                    </Link>
                    <p className="text-xs text-white/30 mt-0.5">
                      {r.location || t("Sem localização")}
                      {r.creator_name && ` • ${t("adicionado por")} ${r.creator_name}`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
