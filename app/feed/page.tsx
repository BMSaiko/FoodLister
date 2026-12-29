"use client";

import React from "react";
import Link from "next/link";
import SmartImage from "@/components/ui/common/SmartImage";
import EmptyState from "@/components/ui/EmptyState";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useFeed, type FeedItem } from "@/hooks/data/useFeed";
import { useInfiniteScroll } from "@/hooks/ui/useInfiniteScroll";
import ToviLoader from "@/components/loading/ToviLoader";
import Icon from "@/components/ui/icons/Icon";
import { formatTimeAgo } from "@/utils/formatters";
import { useLanguage } from "@/contexts";

const TYPE_META = {
  review: { icon: "estrela" },
  list: { icon: "lista-mais" },
  follow: { icon: "utilizador-mais" },
} as const;

function Avatar({ actor }: { actor: FeedItem["actor"] }) {
  const { t } = useLanguage();
  const inner = actor.avatar ? (
    <SmartImage src={actor.avatar} alt={actor.name} sizes="40px" className="object-cover" />
  ) : (
    <Icon name="perfil" className="h-[18px] w-[18px] text-[var(--primary-dark)]" />
  );
  const cls = "relative z-10 flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--primary-light)]";
  // Link irmão do link esticado do cartão (sem <a> dentro de <a>)
  return actor.user_id_code ? (
    <Link href={`/users/${actor.user_id_code}`} aria-label={t("Perfil de {name}", { name: actor.name })} className={`${cls} hover:ring-2 hover:ring-[var(--primary)]`}>
      {inner}
    </Link>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

function FeedCard({ item }: { item: FeedItem }) {
  const { lang, t } = useLanguage();
  const meta = TYPE_META[item.type];
  const label = item.type === "review" ? t("Review") : item.type === "list" ? t("Nova lista") : t("Novo seguidor");
  const text = item.type === "review"
    ? t("fez um review em {name}", { name: item.targetName || t("um restaurante") })
    : item.type === "list"
      ? t("criou a lista {name}", { name: item.targetName })
      : t("começou a seguir {name}", { name: item.targetName || t("outro utilizador") });
  return (
    <article className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[var(--card-bg)] shadow-[var(--card-shadow)] transition-colors hover:border-[var(--primary)]/40">
      <header className="flex items-start gap-3 px-4 py-3.5">
        <Avatar actor={item.actor} />
        <div className="min-w-0 flex-1 break-words">
          <p className="text-[15px] text-[var(--gray-600)]">
            <span className="font-semibold text-[var(--gray-900)]">{item.actor.name}</span>{" "}
            {text}
          </p>
          <time dateTime={item.createdAt} className="text-xs text-[var(--gray-400)]">{formatTimeAgo(item.createdAt, lang)}</time>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-[11px] font-medium uppercase tracking-wider text-[var(--primary)]">
          <Icon name={meta.icon} className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{label}</span>
        </span>
      </header>

      {item.type === "review" && item.images[0] && (
        <div className="px-4 pb-4">
          <div className="relative h-40 w-full overflow-hidden rounded-xl sm:h-44">
            <SmartImage src={item.images[0]} alt="" sizes="(max-width: 768px) 100vw, 640px" className="object-cover" />
          </div>
        </div>
      )}
      {item.type === "list" && (
        <div className="px-4 pb-4">
          {item.images.length > 0 ? (
            <div className="grid grid-cols-3 gap-1.5">
              {item.images.map((src, i) => (
                <div key={i} className="relative h-20 w-full overflow-hidden rounded-[10px] sm:h-24">
                  <SmartImage src={src} alt="" sizes="(max-width: 768px) 33vw, 210px" className="object-cover" />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-14 items-center justify-center rounded-[10px] border border-dashed border-white/[0.08] text-[var(--gray-400)]">
              <Icon name="lista" className="h-5 w-5" />
            </div>
          )}
        </div>
      )}

      <Link href={item.link} aria-label={t("{name}: abrir {label}", { name: item.actor.name, label: label.toLowerCase() })} className="absolute inset-0 z-[1] rounded-2xl" />
    </article>
  );
}

function CardSkeleton({ media }: { media?: boolean }) {
  return (
    <div className="animate-pulse rounded-2xl border border-white/[0.08] bg-[var(--card-bg)] px-4 py-3.5" aria-hidden="true">
      <div className="flex gap-3">
        <div className="h-10 w-10 rounded-full bg-white/[0.06]" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-3 rounded bg-white/[0.06]" />
          <div className="h-3 w-2/5 rounded bg-white/[0.06]" />
        </div>
      </div>
      {media && <div className="mt-3 h-40 rounded-xl bg-white/[0.05]" />}
    </div>
  );
}

export default function FeedPage() {
  const { t } = useLanguage();
  usePageTitle("Feed");
  const { items, loading, loadingMore, error, hasMore, loadMore, reload } = useFeed();

  // Scroll infinito como /restaurants: sentinela 600px antes do fim. Com erro pára (não repete em ciclo); «Tentar novamente» retoma.
  const sentinelRef = useInfiniteScroll({
    hasMore: hasMore && !error,
    loading,
    loadingMore,
    onLoadMore: loadMore,
    threshold: 600,
  });

  const fatal = !!error && !loading && items.length === 0;

  return (
    <div className="min-h-page" style={{ backgroundColor: "var(--background)" }}>
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6 flex items-center gap-2.5">
          <Icon name="atividade" className="h-6 w-6 text-[var(--primary)]" />
          <div>
            <h1 className="text-2xl font-semibold text-[var(--gray-900)]">{t("Feed")}</h1>
            <p className="text-sm text-[var(--gray-500)]">{t("O que anda a acontecer à tua volta")}</p>
          </div>
        </div>

        {fatal ? (
          <EmptyState
            mascot="triste"
            title={t("Não conseguimos carregar o feed")}
            description={t("Erro ao carregar atividade: {error}", { error: error ?? "" })}
            action={<button onClick={reload} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-medium text-white transition-colors hover:bg-[var(--primary-hover)]">{t("Tentar novamente")}</button>}
          />
        ) : loading && items.length === 0 ? (
          <div className="flex items-center justify-center py-12" role="status" aria-label={t("A carregar")}>
            <ToviLoader size="sm" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            mascot="a-dormir"
            title={t("Ainda sem atividade")}
            description={t("Segue amigos e restaurantes para ver aqui as novidades.")}
            action={<Link href="/restaurants" className="inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-[var(--primary)] text-white text-sm font-medium hover:bg-[var(--primary-hover)] transition-colors">{t("Explorar restaurantes")}</Link>}
          />
        ) : (
          <>
            <div className="grid gap-3.5">
              {items.map((item) => (
                <FeedCard key={item.id} item={item} />
              ))}
            </div>

            {hasMore && <div ref={sentinelRef} aria-hidden="true" className="h-2" />}

            {loadingMore && (
              <div className="mt-3.5 grid gap-3.5">
                <CardSkeleton />
                <CardSkeleton media />
              </div>
            )}

            {error && (
              <div role="alert" className="mt-4 rounded-xl border border-[var(--error)]/30 bg-[var(--error)]/10 p-3 text-center text-sm text-[var(--error)]">
                {t("Erro ao carregar atividade: {error}", { error })}
                <button onClick={loadMore} className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-xl border border-white/[0.08] text-[var(--primary)] hover:border-[var(--primary)]/50">
                  {t("Tentar novamente")}
                </button>
              </div>
            )}

            {!hasMore && !error && (
              <p className="py-7 text-center text-[13px] text-[var(--gray-400)]">
                {t("Chegaste ao fim. Segue mais gente para ver mais atividade.")}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
