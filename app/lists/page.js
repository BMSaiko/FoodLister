'use client';

import { useState, useMemo, useRef, Suspense } from 'react';
import { useLanguage } from "@/contexts";
import { useSearchParams } from 'next/navigation';
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { useLists } from '@/hooks/data/useLists';
import ListCard from '@/components/ui/RestaurantManagement/ListCard';
import Link from 'next/link';
import Reveal from '@/components/ui/Reveal';
import { Container } from '@/components/ui/Container';
import { usePageTitle } from "@/hooks/usePageTitle";
import Icon from '@/components/ui/icons/Icon';
import { useOffScreenCards } from '@/hooks/ui/useOffScreenCards';
import { choiceField, textField, useUrlState } from '@/hooks/navigation/useUrlState';

const likesOf = (l) => {
  const lc = l.like_count;
  return Array.isArray(lc) ? (lc[0]?.count ?? 0) : (typeof lc === 'object' && lc ? (lc.count ?? 0) : (typeof lc === 'number' ? lc : 0));
};
const countOf = (l) => l.restaurantCount || l.restaurants?.length || 0;

const newestFirst = (a, b) => {
  const first = String(a.created_at);
  const second = String(b.created_at);
  if (first === second) return 0;
  return first < second ? 1 : -1;
};

const sortFns = {
  recent: newestFirst,
  likes: (a, b) => likesOf(b) - likesOf(a),
  size: (a, b) => countOf(b) - countOf(a),
  name: (a, b) => a.name.localeCompare(b.name, 'pt'),
};

const viewSchema = {
  tag: textField('tag'),
  sort: choiceField('sort', Object.keys(sortFns), 'recent'),
};

const chipCls = (on) =>
  `px-4 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${
    on
      ? 'bg-[var(--primary)] text-black'
      : 'bg-white/[0.03] border border-white/[0.08] text-[var(--foreground-secondary)] hover:bg-white/[0.06]'
  }`;

const sideBtnCls = (on) =>
  `flex w-full justify-between items-center min-h-10 px-3 rounded-[10px] text-sm text-left transition-colors ${
    on ? 'bg-[var(--primary)]/15 text-[var(--primary)] font-semibold' : 'text-[var(--foreground-secondary)] hover:bg-white/5'
  }`;

const toolCls =
  'w-full min-h-10 px-3 rounded-[10px] bg-white/[0.04] border border-white/[0.08] text-[var(--foreground)] text-sm';

const GRID_CLASS = 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 min-[900px]:gap-x-6 min-[900px]:gap-y-7';

function ListGrid({ lists, restored, userId, onDelete }) {
  const ref = useRef(null);
  const deferredHeights = useOffScreenCards(ref, lists.map(({ id }) => id).join());

  return (
    <div ref={ref} className={GRID_CLASS}>
      {lists.map((list, index) => {
        const deferredHeight = deferredHeights?.[index];
        if (deferredHeight) return <div key={list.id} style={{ height: deferredHeight }} />;
        const card = (
          <ListCard
            list={list}
            restaurantCount={countOf(list)}
            isOwner={list.userRole === 'owner' || list.creator_id === userId}
            onDelete={onDelete}
          />
        );
        if (restored) return <div key={list.id}>{card}</div>;
        return <Reveal key={list.id} delay={(index % 6) * 0.06}>{card}</Reveal>;
      })}
    </div>
  );
}

function ListsContent() {
  const { user } = useAuthUser();
  const { t } = useLanguage();
  const SORTS = {
    recent: { label: t('Mais recentes'), fn: sortFns.recent },
    likes: { label: t('Mais gostadas'), fn: sortFns.likes },
    size: { label: t('Mais restaurantes'), fn: sortFns.size },
    name: { label: t('Nome A–Z'), fn: sortFns.name },
  };
  const [{ tag: requestedTag, sort: sortKey }, setView] = useUrlState(viewSchema);
  const [tagQuery, setTagQuery] = useState('');
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('search');
  const { lists, loading, error, restored, reload, removeList } = useLists(searchQuery);

  // etiquetas únicas com contagem de listas
  const tagCounts = useMemo(() => {
    const counts = {};
    lists.forEach((l) => (l.tags || []).forEach((tag) => { counts[tag] = (counts[tag] || 0) + 1; }));
    return counts;
  }, [lists]);
  const activeTag = tagCounts[requestedTag] > 0 ? requestedTag : '';
  const allTags = Object.keys(tagCounts);
  const visibleTags = allTags.filter((tag) => tag.toLowerCase().includes(tagQuery.toLowerCase()));

  const filteredLists = useMemo(() => {
    const base = activeTag ? lists.filter((l) => (l.tags || []).includes(activeTag)) : lists;
    return base.slice().sort(SORTS[sortKey].fn);
  }, [lists, activeTag, sortKey]);

  const isMine = (l) => l.userRole === 'owner' || l.creator_id === user?.id;
  const splitting = Boolean(user) && !searchQuery;
  const gridLists = splitting ? filteredLists.filter(isMine) : filteredLists;
  const othersLists = splitting ? filteredLists.filter((l) => !isMine(l)) : [];

  const sortSelect = (
    <select value={sortKey} onChange={(e) => setView({ sort: e.target.value })} aria-label={t('Ordenar listas')} className={toolCls}>
      {Object.entries(SORTS).map(([k, s]) => (
        <option key={k} value={k} className="bg-[#111]">{s.label}</option>
      ))}
    </select>
  );

  return (
    <main className="min-h-page bg-[var(--background)]">
      <Container className="py-6 sm:py-8">
        <div className="grid gap-0 grid-cols-[minmax(0,1fr)] min-[900px]:grid-cols-[220px_minmax(0,1fr)] min-[900px]:gap-12">
          {/* Sidebar (desktop) */}
          {!error && (allTags.length > 0 || lists.length > 0) && (
            <aside aria-label={t('Etiquetas')} className="hidden min-[900px]:block sticky top-28 self-start max-h-[calc(100vh-8rem)] overflow-y-auto">
              <div className="grid gap-2 mb-3">
                {sortSelect}
                <input
                  type="search"
                  value={tagQuery}
                  onChange={(e) => setTagQuery(e.target.value)}
                  placeholder={t('Procurar etiqueta')}
                  aria-label={t('Procurar etiqueta')}
                  className={toolCls}
                />
              </div>
              <h3 className="mb-3 font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--foreground-muted)]">{t('Etiquetas')}</h3>
              <button type="button" aria-pressed={!activeTag} onClick={() => setView({ tag: '' })} className={sideBtnCls(!activeTag)}>
                {t('Todas')} <small className="font-mono text-[11px] opacity-70">{lists.length}</small>
              </button>
              {visibleTags.map((tag) => (
                <button key={tag} type="button" aria-pressed={activeTag === tag} onClick={() => setView({ tag: activeTag === tag ? '' : tag })} className={sideBtnCls(activeTag === tag)}>
                  #{tag} <small className="font-mono text-[11px] opacity-70">{tagCounts[tag]}</small>
                </button>
              ))}
            </aside>
          )}

          <section className="min-w-0 min-[900px]:col-start-2 min-[900px]:row-start-1">
            {/* Header */}
            <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
              <div>
                <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--foreground)] tracking-tighter leading-tight">
                  {searchQuery
                    ? t('Resultados para "{q}"', { q: searchQuery })
                    : user
                      ? t('As Tuas Listas')
                      : t('Listas públicas')}
                </h1>
                <p className="text-[var(--foreground-secondary)] mt-1.5">
                  {searchQuery
                    ? t('{count} lista(s) encontrada(s)', { count: filteredLists.length })
                    : user
                      ? t('Organiza os teus restaurantes em listas personalizadas')
                      : t('Restaurantes organizados pela comunidade')}
                </p>
              </div>
              <Link
                href="/lists/create"
                className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-black font-semibold rounded-full hover:bg-[var(--primary-hover)] transition-colors"
              >
                <Icon name="mais" className="w-4 h-4" />
                {t('Nova Lista')}
              </Link>
            </div>

            {/* Chips (mobile) */}
            {!error && allTags.length > 0 && (
              <div className="min-[900px]:hidden mb-5 grid gap-3">
                <div className="overflow-x-auto tag-filter-scroll scrollbar-hide pb-2 -mx-4 px-4" role="group" aria-label={t('Filtrar por etiqueta')}>
                  <div className="flex gap-2 min-w-max">
                    <button type="button" aria-pressed={!activeTag} onClick={() => setView({ tag: '' })} className={chipCls(!activeTag)}>
                      {t('Todas')} <small className="font-mono text-[11px] opacity-70">{lists.length}</small>
                    </button>
                    {allTags.map((tag) => (
                      <button key={tag} type="button" aria-pressed={activeTag === tag} onClick={() => setView({ tag: activeTag === tag ? '' : tag })} className={chipCls(activeTag === tag)}>
                        #{tag} <small className="font-mono text-[11px] opacity-70">{tagCounts[tag]}</small>
                      </button>
                    ))}
                  </div>
                </div>
                {sortSelect}
              </div>
            )}

            {/* Grid */}
            {loading ? (
              <div className={GRID_CLASS} aria-busy="true">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="grid gap-3.5 animate-pulse">
                    <div className="aspect-[16/10] rounded-2xl bg-white/[0.06]" />
                    <div className="h-3.5 w-[30%] rounded bg-white/[0.06]" />
                    <div className="h-5 w-3/4 rounded bg-white/[0.06]" />
                    <div className="h-3 w-[55%] rounded bg-white/[0.06]" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="text-center py-20" role="alert">
                <h2 className="text-2xl font-bold text-[var(--foreground)] mb-3">{t('Não foi possível carregar as listas')}</h2>
                <p className="text-[var(--foreground-secondary)] mb-6 max-w-md mx-auto">{t('Verifica a ligação e tenta de novo.')}</p>
                <button
                  type="button"
                  onClick={() => reload()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-black font-semibold rounded-full hover:bg-[var(--primary-hover)] transition-colors"
                >
                  <Icon name="atualizar" className="w-4 h-4" />
                  {t('Tentar de novo')}
                </button>
              </div>
            ) : gridLists.length > 0 ? (
              <ListGrid lists={gridLists} restored={restored} userId={user?.id} onDelete={removeList} />
            ) : (
              <div className="text-center py-20">
                <div className="w-20 h-20 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-6 empty-state-icon">
                  {searchQuery ? (
                    <Icon name="pesquisa" className="w-8 h-8 text-amber-400" />
                  ) : (
                    <Icon name="lista-ok" className="w-8 h-8 text-amber-400" />
                  )}
                </div>
                <h2 className="text-2xl font-bold text-[var(--foreground)] mb-3">
                  {searchQuery ? t('Sem resultados') : user ? t('Nenhuma lista criada') : t('Ainda não há listas públicas')}
                </h2>
                <p className="text-[var(--foreground-secondary)] mb-6 max-w-md mx-auto">
                  {searchQuery
                    ? t('Não encontramos listas que correspondam a "{q}".', { q: searchQuery })
                    : user
                      ? t('Cria a tua primeira lista para organizar os teus restaurantes favoritos.')
                      : t('Quando alguém criar uma lista pública, ela aparece aqui.')}
                </p>
                {searchQuery ? (
                  <Link href="/lists" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/[0.03] border border-white/[0.08] text-[var(--foreground)] font-medium rounded-full hover:bg-white/[0.06] transition-colors">
                    {t('Limpar pesquisa')}
                  </Link>
                ) : user ? (
                  <Link href="/lists/create" className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-black font-semibold rounded-full hover:bg-[var(--primary-hover)] transition-colors">
                    <Icon name="mais" className="w-4 h-4" />
                    {t('Criar Nova Lista')}
                  </Link>
                ) : null}
              </div>
            )}

            {splitting && othersLists.length > 0 && (
              <section aria-label={t('Listas públicas')} className="mt-10">
                <h2 className="text-xl font-bold text-[var(--foreground)] mb-4">{t('Listas públicas')}</h2>
                <ListGrid lists={othersLists} restored={restored} userId={user?.id} onDelete={removeList} />
              </section>
            )}
          </section>
        </div>
      </Container>

      {/* Floating Action Button */}
      <div className="fab-enter fixed bottom-20 md:bottom-8 right-4 md:right-8 z-40" style={{ animationDelay: '0.5s' }}>
        <Link
          href="/lists/create"
          className="w-14 h-14 rounded-full bg-[var(--primary)] text-black flex items-center justify-center shadow-lg hover:bg-[var(--primary-hover)] transition-colors fab-glow"
          title={t('Criar lista')}
        >
          <Icon name="mais" className="w-6 h-6" />
        </Link>
      </div>
    </main>
  );
}

export default function ListsPage() {
  usePageTitle("Listas - FoodLister");
  return (
    <Suspense fallback={<div className="min-h-page bg-[var(--background)]" />}>
      <ListsContent />
    </Suspense>
  );
}
