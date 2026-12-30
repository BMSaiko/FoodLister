"use client";

import "leaflet/dist/leaflet.css";


import React, { Suspense, useState, useMemo, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { useAllRestaurants } from "@/hooks/data/useAllRestaurants";
import type { RestaurantWithDetails } from "@/libs/types";
import Ico from "@/components/ui/icons/Ico";
import NearbyBar from "@/components/ui/Nearby/NearbyBar";
import DraftInput from "@/components/ui/Filters/DraftInput";
import { textField, useUrlState } from "@/hooks/navigation/useUrlState";
import { useNearbyView } from "@/hooks/restaurants/useNearbyView";
import Link from "next/link";
import { usePageTitle } from "@/hooks/usePageTitle";
import { hasReviews } from "@/libs/restaurantRating";
import ToviLoader from "@/components/loading/ToviLoader";
import { thumbFor, toviFor } from "@/utils/restaurantThumb";
import { useLanguage } from "@/contexts";

function MapLoading() {
  const { t } = useLanguage();
  return (
    <div className="h-full bg-[var(--background)] flex flex-col items-center justify-center">
      <ToviLoader size="sm" />
      <p className="text-[11px] text-white/50 mt-3">{t("A carregar mapa...")}</p>
    </div>
  );
}

const RestaurantMap = dynamic(() => import("@/components/ui/RestaurantMap/RestaurantMap"), {
  ssr: false,
  loading: () => <MapLoading />,
});

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300";
const retryBtn = `min-h-[44px] px-4 rounded-full bg-amber-500/15 border border-amber-500/50 text-amber-300 text-sm ${focusRing}`;

type Sheet = 0 | 1 | 2; // fechada / meia / cheia

const searchSchema = { search: textField("search") };

function MapContent() {
  const { t } = useLanguage();
  usePageTitle("Mapa - FoodLister");
  const { restaurants, loading, error, refetch } = useAllRestaurants();
  const [sheet, setSheet] = useState<Sheet>(1);
  const [{ search: searchQuery }, setSearch] = useUrlState(searchSchema);
  const [searchVersion, setSearchVersion] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const nearby = useNearbyView();
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // ponytail: map recentres when nearby lookup returns a user location
  const nearbyCenter: [number, number] | null =
    nearby.active && nearby.userLocation ? [nearby.userLocation.lat, nearby.userLocation.lng] : null;
  // ponytail: zoom scales with radius so all pins fit (2km->15, 5->14, 10->13, 25->12)
  const nearbyZoom = nearby.active ? Math.max(11, 16 - Math.log2(nearby.radius)) : 10;

  const restaurantsWithCoords = useMemo(
    () => restaurants.filter((r) => r.latitude != null && r.longitude != null),
    [restaurants]
  );
  const restaurantsWithoutCoords = useMemo(
    () => restaurants.filter((r) => r.latitude == null || r.longitude == null),
    [restaurants]
  );

  const searchLower = searchQuery.trim().toLowerCase();
  const filteredRestaurants = useMemo(() => {
    let base = restaurantsWithCoords;
    if (searchLower) {
      base = base.filter(
        r => r.name.toLowerCase().includes(searchLower) ||
             (r.location || "").toLowerCase().includes(searchLower)
      );
    }
    return base;
  }, [restaurantsWithCoords, searchLower]);

  // ponytail: when nearby is active, map shows only results within radius
  const mapRestaurants = nearby.active && nearby.restaurants?.length
    ? nearby.restaurants
    : filteredRestaurants;

  // Atalhos: "/" foca a pesquisa, "Esc" fecha seleção e baixa a folha
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Escape") {
        if (typing) el.blur();
        setSelectedId(null);
        setSheet((s) => (s === 2 ? 1 : s));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Setas ↑↓ navegam os itens da lista
  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>("button[data-item]") ?? []);
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    items[Math.min(items.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  };

  const sheetHeight = ["h-14", "h-[42%]", "h-[78%]"][sheet];
  const nearbyStatus = nearby.active && (nearby.loading || nearby.error);

  return (
    <main className="min-h-page bg-[var(--background)]">
      <div className="relative h-[calc(100dvh-148px)] md:h-[calc(100dvh-60px)] min-h-0">
        {/* Mapa a toda a largura */}
        <div className="absolute inset-0">
          {loading ? (
            <div className="h-full bg-[var(--background-secondary)] flex items-center justify-center">
              <ToviLoader size="sm" />
            </div>
          ) : error ? (
            <div className="h-full flex flex-col items-center justify-center gap-3" role="alert">
              <p className="text-red-400 text-sm">{t("Erro ao carregar mapa:")} {error}</p>
              <button onClick={refetch} className={retryBtn}>{t("Tentar novamente")}</button>
            </div>
          ) : (
            <RestaurantMap
              restaurants={mapRestaurants as RestaurantWithDetails[]}
              selectedId={selectedId}
              onSelect={setSelectedId}
              focusCenter={nearbyCenter}
              focusZoom={nearbyZoom}
              userLocation={nearby.userLocation}
            />
          )}
        </div>

        {/* Pesquisa, Perto de mim e «sem localização» flutuantes */}
        <div className="absolute top-2 left-2 right-14 lg:left-[26rem] lg:right-16 z-[1001] flex flex-col gap-2 pointer-events-none [&>*]:pointer-events-auto">
          <div className="relative max-w-md">
            <DraftInput
              key={searchVersion}
              ref={searchRef}
              type="text"
              aria-label={t("Pesquisar restaurante")}
              placeholder={t("Pesquisar restaurante... ( / )")}
              value={searchQuery}
              onCommit={(search) => setSearch({ search })}
              className={`w-full min-h-[44px] pl-10 pr-10 rounded-full bg-[#0d0d0d]/95 backdrop-blur border border-white/[0.08] text-sm text-white/90 placeholder:text-white/40 ${focusRing}`}
            />
            <Ico name="search" className="absolute pointer-events-none left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
            {searchQuery && (
              <button
                onClick={() => { setSearchVersion((version) => version + 1); setSearch({ search: "" }); }}
                aria-label={t("Limpar pesquisa")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-white/50 hover:text-white/90"
              >
                <Ico name="x" className="h-4 w-4" />
              </button>
            )}
          </div>
          <NearbyBar
            active={nearby.active}
            onToggle={nearby.toggle}
            radius={nearby.radius}
            onRadius={nearby.changeRadius}
            loading={nearby.loading}
            error={nearby.error}
            locationError={nearby.locationError}
          />
          {restaurantsWithoutCoords.length > 0 && (
            <button
              onClick={() => setSheet(2)}
              className={`self-start inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-[13px] bg-[#0d0d0d]/95 backdrop-blur border border-amber-500/30 text-amber-300 ${focusRing}`}
            >
              <Ico name="pin" className="h-4 w-4" />
              {restaurantsWithoutCoords.length} {t("sem localização")}
            </button>
          )}
        </div>

        {/* Folha com 3 alturas (mobile) / cartão à esquerda (desktop) */}
        <section
          aria-label={t("Restaurantes no mapa")}
          className={`absolute z-[1000] inset-x-0 bottom-0 ${sheetHeight} lg:inset-x-auto lg:left-4 lg:top-4 lg:bottom-4 lg:w-96 ${
            sheet === 0 ? "lg:h-14 lg:bottom-auto" : "lg:h-auto"
          } flex flex-col rounded-t-2xl lg:rounded-2xl bg-[#0d0d0d]/95 backdrop-blur border border-white/[0.08] shadow-2xl transition-[height] duration-200 motion-reduce:transition-none`}
        >
          <button
            onClick={() => setSheet((s) => ((s + 1) % 3) as Sheet)}
            aria-label={t("Alterar altura da lista")}
            className={`flex items-center justify-between gap-3 px-4 min-h-[56px] flex-shrink-0 text-left rounded-t-2xl ${focusRing}`}
          >
            <span className="text-sm font-bold text-white/90">{t("Restaurantes no Mapa")}</span>
            <span className="flex items-center gap-2">
              <span aria-live="polite" className="text-xs text-white/60 bg-white/[0.06] px-2.5 py-1 rounded-full">
                {mapRestaurants.length}
              </span>
              <Ico name="chevron" className={`h-4 w-4 text-white/60 transition-transform ${sheet === 2 ? "" : "rotate-180"}`} />
            </span>
          </button>

          {sheet > 0 && (
            <div ref={listRef} onKeyDown={onListKey} className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-1.5">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-14 rounded-xl bg-white/[0.03] border border-white/[0.06] animate-pulse" />
                ))
              ) : error ? (
                <div className="p-2" role="alert">
                  <p className="text-sm text-red-400 mb-2">{t("Erro:")} {error}</p>
                  <button onClick={refetch} className={retryBtn}>{t("Tentar novamente")}</button>
                </div>
              ) : nearbyStatus ? (
                <p className="text-sm text-white/60 p-2">{nearby.loading ? t("A localizar...") : nearby.error}</p>
              ) : mapRestaurants.length === 0 ? (
                <p className="text-sm text-white/60 p-2">
                  {searchQuery ? t("Nenhum resultado.") : t("Ainda não há restaurantes com localização.")}
                </p>
              ) : (
                mapRestaurants.map((r) => (
                  <button
                    key={r.id}
                    data-item
                    style={{ contentVisibility: "auto", containIntrinsicSize: "auto 56px" }}
                    onClick={() => { setSelectedId(r.id); setSheet(1); }}
                    className={`w-full text-left flex items-center gap-3 p-3 min-h-[56px] rounded-xl border border-white/[0.06] hover:bg-white/[0.05] transition-colors group ${focusRing} ${
                      selectedId === r.id ? "ring-1 ring-amber-500/40 bg-amber-500/[0.06]" : "bg-white/[0.02]"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumbFor(r as RestaurantWithDetails)}
                      alt=""
                      loading="lazy"
                      onError={(e) => { const t = e.currentTarget; if (!t.src.includes("/mascot/")) t.src = toviFor(r.id); }}
                      className="w-12 h-12 rounded-lg bg-white/[0.04] flex-shrink-0 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white/90 truncate group-hover:text-amber-400 transition-colors">{r.name}</p>
                      <p className="text-xs text-white/50 truncate">{r.location || t("Sem localização")}</p>
                    </div>
                    {hasReviews(r.rating) && (
                      <span className="text-xs text-amber-400/80 ml-auto flex-shrink-0">★ {r.rating.toFixed(1)}</span>
                    )}
                  </button>
                ))
              )}
              {restaurantsWithoutCoords.length > 0 && (
                <p className="text-xs text-amber-400/80 pt-2 px-1">
                  {restaurantsWithoutCoords.length} {t("restaurante(s) sem coordenadas —")}{" "}
                  <Link href="/restaurants/no-coords" className="underline font-medium text-amber-400">
                    {t("ver lista completa")}
                  </Link>
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function MapPage() {
  return (
    <Suspense fallback={<div className="min-h-page bg-[var(--background)]" />}>
      <MapContent />
    </Suspense>
  );
}
