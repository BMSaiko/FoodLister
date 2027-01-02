'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSmartBackNavigation } from '@/hooks/navigation/useSmartBackNavigation';
import { usePageTitle } from '@/hooks/usePageTitle';
import Link from 'next/link';
import { useMeal, type MealAnswer, type MealDetail } from '@/hooks/data/useMeal';
import ErrorBoundary from '@/components/ui/ErrorBoundary';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import { toast } from 'react-toastify';
import { useLanguage } from "@/contexts";
import { localeForLang } from "@/libs/languages";
import Modal from '@/components/ui/Modal';
import MealDetailSkeleton from "@/components/skeletons/MealDetailSkeleton";
import Icon from '@/components/ui/icons/Icon';
import type { IconName } from '@/components/ui/icons/names';
import { useOptimisticAction } from '@/libs/query/optimistic';
import { usePressPreview } from '@/libs/query/usePressPreview';
import { HttpError } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';
import { useViewerId } from '@/hooks/auth/useViewerId';
import type { AgendaMeal } from '@/libs/meals/agenda';
import PendingMark from '@/components/pwa/PendingMark';

export default function MealDetailsPage() {
  const { t, lang } = useLanguage();
  const mealTypeLabels: Record<string, string> = {
    'pequeno-almoco': t("Pequeno Almoço"),
    'almoco': t("Almoço"),
    'brunch': t("Brunch"),
    'lanche': t("Lanche"),
    'jantar': t("Jantar"),
    'ceia': t("Ceia")
  };
  const params = useParams();
  const router = useRouter();
  const { navigateBack } = useSmartBackNavigation({ fallbackRoute: '/meals' });
  const mealId = params.id as string;

  const { meal, status, queryKey, onEdited, reload } = useMeal(mealId);
  usePageTitle(meal?.restaurant?.name ? `${meal.restaurant.name} - FoodLister` : t("FoodLister - Refeição"));
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editForm, setEditForm] = useState({ mealDate: '', mealTime: '', mealType: '', durationMinutes: 0 });
  const [saving, setSaving] = useState(false);

  const { mutate: answerMeal, isPending: answering, preview: previewAnswer, cancelPreview: cancelAnswerPreview } = useOptimisticAction<
    { status: MealAnswer },
    { participantStatus: MealDetail['participantStatus']; participants: MealDetail['participants'] } | undefined
  >({
    mutationFn: async ({ status }, signal) => {
      const response = await fetch('/api/meals/participants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mealId, status }),
        signal,
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new HttpError(response.status, typeof body?.error === 'string' ? body.error : undefined);
      }
    },
    apply: (cacheClient, { status }) => {
      const current = cacheClient.getQueryData<MealDetail | null>(queryKey);
      if (!current) return undefined;
      const previous = { participantStatus: current.participantStatus, participants: current.participants };
      cacheClient.setQueryData<MealDetail | null>(queryKey, cur => cur && {
        ...cur,
        participantStatus: status,
        participants: cur.participants.map(participant =>
          participant.userId === viewer ? { ...participant, status } : participant
        ),
      });
      return previous;
    },
    revert: (cacheClient, _vars, previous) => {
      if (!previous) return;
      cacheClient.setQueryData<MealDetail | null>(queryKey, cur => cur && { ...cur, ...previous });
    },
    event: 'meal',
    scope: [queryKey],
    action: 'meal-rsvp',
    queueOffline: ({ status }) => [{ type: 'meal-answer', ids: [mealId], desired: status }],
    resourceKey: () => `meal:${mealId}`,
  });

  const bindAnswer = usePressPreview<{ status: MealAnswer }>({
    preview: previewAnswer,
    cancelPreview: cancelAnswerPreview,
    commit: answerMeal,
  });

  const mealsKey = queryKeys.viewer(viewer, 'meals');
  const { mutate: deleteMeal } = useOptimisticAction<
    { mealId: string },
    { meal: AgendaMeal; index: number } | undefined
  >({
    mutationFn: async ({ mealId }, signal) => {
      const response = await fetch(`/api/meals/${mealId}`, { method: 'DELETE', signal });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new HttpError(response.status, typeof body?.error === 'string' ? body.error : undefined);
      }
    },
    apply: cacheClient => {
      const current = cacheClient.getQueryData<AgendaMeal[]>(mealsKey);
      const index = current?.findIndex(entry => entry.id === mealId) ?? -1;
      if (!current || index === -1) return undefined;
      const entry = current[index];
      cacheClient.setQueryData<AgendaMeal[]>(mealsKey, cur => cur?.filter(item => item.id !== mealId));
      return { meal: entry, index };
    },
    revert: (cacheClient, _vars, previous) => {
      if (!previous) return;
      cacheClient.setQueryData<AgendaMeal[]>(mealsKey, cur => {
        if (!cur || cur.some(item => item.id === previous.meal.id)) return cur;
        const restored = [...cur];
        restored.splice(Math.min(previous.index, restored.length), 0, previous.meal);
        return restored;
      });
    },
    event: 'meal',
    scope: [mealsKey],
    action: 'delete-meal',
    resourceKey: ({ mealId }) => `meal:${mealId}`,
  });

  const handleDownloadIcs = () => {
    window.open(`/api/meals/${mealId}/ics?lang=${lang}`, '_blank');
  };

  const handleGoogleCalendar = () => {
    if (meal?.googleCalendarLink) {
      window.open(meal.googleCalendarLink, '_blank');
    }
  };

  const handleEdit = () => {
    if (!meal) return;
    setEditForm({
      mealDate: meal.mealDate,
      mealTime: meal.mealTime,
      mealType: meal.mealType,
      durationMinutes: meal.durationMinutes
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async () => {
    if (!meal) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/meals/${mealId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });

      if (response.ok) {
        const result = await response.json();
        await onEdited({
          mealDate: result.data.meal_date,
          mealTime: result.data.meal_time,
          mealType: result.data.meal_type,
          durationMinutes: result.data.duration_minutes
        });
        setShowEditModal(false);
        toast.success(t('Refeição atualizada com sucesso!'));
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || t('Erro ao atualizar refeição'));
      }
    } catch (error) {
      console.error('Error updating meal:', error);
      toast.error(t('Erro ao atualizar refeição'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!meal) return;
    setShowDeleteModal(false);
    deleteMeal({ mealId });
    router.push('/meals');
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString(localeForLang(lang), {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'accepted':
        return <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded-full">{t("Aceite")}</span>;
      case 'declined':
        return <span className="px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded-full">{t("Recusado")}</span>;
      case 'pending':
        return <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs font-medium rounded-full">{t("Pendente")}</span>;
      default:
        return null;
    }
  };

  if (status === 'loading') {
    return (
      <ErrorBoundary pageName="MealDetails">
        <MealDetailSkeleton />
      </ErrorBoundary>
    );
  }

  if (status === 'error') {
    return (
      <ErrorBoundary pageName="MealDetails">
        <div className="min-h-page bg-[var(--background)]">
          <ErrorState
            title={t("Não conseguimos carregar a refeição")}
            description={t("Verifica a ligação e tenta de novo.")}
            onRetry={reload}
            backHref="/meals"
            backLabel={t("Voltar às refeições")}
          />
        </div>
      </ErrorBoundary>
    );
  }

  if (status === 'notFound' || !meal) {
    return (
      <ErrorBoundary pageName="MealDetails">
        <div className="min-h-page bg-[var(--background)]">
          <EmptyState
            mascot="triste"
            title={t("Refeição não encontrada")}
            description={t("A refeição que procuras não existe ou foi removida.")}
            action={
              <Link
                href="/meals"
                className="inline-flex items-center justify-center gap-2 rounded-xl px-5 min-h-[44px] text-sm font-medium border border-[var(--gray-200)] text-[var(--foreground)] hover:bg-[var(--background-secondary)] transition-colors"
              >
                <Icon name="seta-esq" className="h-4 w-4" />
                {t("Voltar às refeições")}
              </Link>
            }
          />
        </div>
      </ErrorBoundary>
    );
  }

  const mealDateTime = new Date(`${meal.mealDate}T${meal.mealTime}`);
  const isMealPast = mealDateTime < new Date();
  const canRespond = !isMealPast && meal.participantStatus !== null && meal.participantStatus !== undefined;
  const timeLabel = (() => {
    const start = (meal.mealTime || '').slice(0, 5);
    if (!start || !meal.durationMinutes) return start;
    const [h, m] = start.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return start;
    const end = (h * 60 + m + meal.durationMinutes) % 1440;
    return `${start} – ${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
  })();

  const rsvp = canRespond ? (
    <div className="grid grid-cols-1 gap-2.5">
      <button
        {...bindAnswer({ status: 'accepted' })}
        disabled={answering}
        className={`flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-3 font-semibold text-white transition-colors disabled:opacity-50 ${
          meal.participantStatus === 'accepted'
            ? 'bg-green-600 ring-2 ring-green-400 ring-offset-2 ring-offset-[var(--background)] hover:bg-green-700'
            : 'bg-green-600 hover:bg-green-700'
        }`}
      >
        <Icon name="visto" className="h-5 w-5 !text-white" />
        <span>{meal.participantStatus === 'accepted' ? t('Aceite ✓') : t('Confirmar Presença')}</span>
      </button>
      <button
        {...bindAnswer({ status: 'declined' })}
        disabled={answering}
        className={`flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-4 py-3 font-semibold transition-colors disabled:opacity-50 ${
          meal.participantStatus === 'declined'
            ? 'border-red-400 bg-red-500/15 text-red-300 ring-2 ring-red-400 ring-offset-2 ring-offset-[var(--background)]'
            : 'border-red-400/40 text-red-400 hover:bg-red-500/10'
        }`}
      >
        <Icon name="fechar" className="h-5 w-5 !text-current" />
        <span>{meal.participantStatus === 'declined' ? t('Recusado ✓') : t('Recusar')}</span>
      </button>
      <PendingMark type="meal-answer" ids={[mealId]} />
    </div>
  ) : null;

  const facts: Array<{ icon: IconName; label: string; value: string }> = [
    { icon: 'calendario', label: t('Data'), value: formatDate(meal.mealDate) },
    { icon: 'horario', label: t('Hora'), value: timeLabel },
    { icon: 'horario', label: t('Duração'), value: t('{n} minutos', { n: meal.durationMinutes }) },
  ];
  if (meal.restaurant?.location) {
    facts.push({ icon: 'pin', label: t('Localização'), value: meal.restaurant.location });
  }

  return (
    <ErrorBoundary pageName="MealDetails">
    <div className="min-h-page bg-[var(--background)]">
      <main className={`container mx-auto max-w-5xl px-4 py-8 ${canRespond ? 'pb-32 lg:pb-8' : ''}`}>
        <button
          onClick={navigateBack}
          className="mb-4 flex min-h-[44px] items-center text-white/50 transition-colors hover:text-amber-500"
        >
          <Icon name="seta-esq" className="mr-2 h-4 w-4" />
          {t("Voltar")}
        </button>

        {/* Cabeçalho */}
        <header className="mb-6 flex items-center gap-4">
          <div className="relative flex h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-2xl bg-amber-500/15 text-amber-500 sm:h-20 sm:w-20">
            <Icon name="restaurantes" className="absolute h-7 w-7" />
            {meal.restaurant?.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={meal.restaurant.image}
                alt=""
                className="relative z-10 h-full w-full object-cover"
                onError={(e) => e.currentTarget.remove()}
              />
            )}
          </div>
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-400">
                {mealTypeLabels[meal.mealType] || meal.mealType}
              </span>
              {meal.isOrganizer && (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-400">
                  {t("Organizador")}
                </span>
              )}
              {meal.participantStatus && getStatusBadge(meal.participantStatus)}
            </div>
            <h1 className="break-words text-2xl font-bold text-white/90 sm:text-3xl">
              {meal.restaurant?.name || t('Restaurante')}
            </h1>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
          <div className="space-y-4">
            <section className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-5">
              {facts.map((f, i) => (
                <div key={f.label} className={`flex items-start gap-3 py-3 ${i > 0 ? 'border-t border-white/[0.06]' : ''}`}>
                  <Icon name={f.icon} className="mt-1 h-5 w-5 flex-none text-amber-500" />
                  <div className="min-w-0">
                    <p className="text-xs text-white/40">{f.label}</p>
                    <p className="break-words font-medium text-white/90 first-letter:uppercase">{f.value}</p>
                  </div>
                </div>
              ))}
            </section>

            <section className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/40">{t("Organizador")}</h2>
              <div className="flex items-center gap-3">
                {meal.organizer?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={meal.organizer.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-amber-500/15 text-sm font-semibold text-amber-400">
                    {meal.organizer?.displayName?.charAt(0) || '?'}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-medium text-white/90">{meal.organizer?.displayName || t('Utilizador')}</p>
                  {meal.organizer?.userIdCode && <p className="text-xs text-white/40">{meal.organizer.userIdCode}</p>}
                </div>
              </div>
            </section>

            {meal.participants.length > 0 && (
              <section className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5">
                <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/40">
                  <Icon name="utilizadores" className="h-4 w-4 text-amber-500" />
                  {t("Participantes ({n})", { n: meal.participants.length })}
                </h2>
                <ul>
                  {meal.participants.map((participant, i) => (
                    <li key={participant.id} className={`flex items-center gap-3 py-2.5 ${i > 0 ? 'border-t border-white/[0.06]' : ''}`}>
                      {participant.profile?.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={participant.profile.avatarUrl} alt="" className="h-9 w-9 flex-none rounded-full object-cover" />
                      ) : (
                        <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white/[0.07] text-sm font-medium text-white/50">
                          {participant.profile?.displayName?.charAt(0) || '?'}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white/90">{participant.profile?.displayName || t('Utilizador')}</p>
                        {participant.profile?.userIdCode && <p className="text-xs text-white/40">{participant.profile.userIdCode}</p>}
                      </div>
                      {getStatusBadge(participant.status)}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {meal.restaurant?.id && (
              <Link
                href={`/restaurants/${meal.restaurant.slug || meal.restaurant.id}`}
                className="inline-flex min-h-[44px] items-center font-semibold text-amber-500 hover:text-amber-400"
              >
                {t("Ver página do restaurante →")}
              </Link>
            )}
          </div>

          {/* Painel de ações */}
          <aside className="lg:sticky lg:top-24">
            <div className="grid gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-white/40">{t("Ações")}</h2>
              {rsvp && <div className="hidden lg:block">{rsvp}</div>}
              <button
                onClick={handleDownloadIcs}
                className="flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/10 px-4 py-3 font-semibold text-white/90 transition-colors hover:border-amber-500/50 hover:bg-amber-500/10"
              >
                <Icon name="descarregar" className="h-5 w-5" />
                <span>{t("Download .ics (Calendário)")}</span>
              </button>
              {meal.googleCalendarLink && (
                <button
                  onClick={handleGoogleCalendar}
                  className="flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/10 px-4 py-3 font-semibold text-white/90 transition-colors hover:border-amber-500/50 hover:bg-amber-500/10"
                >
                  <Icon name="externo" className="h-5 w-5" />
                  <span>{t("Adicionar ao Google Calendar")}</span>
                </button>
              )}
              {meal.isOrganizer && (
                <>
                  <hr className="border-white/[0.06]" />
                  <button
                    onClick={handleEdit}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 font-semibold text-white/90 transition-colors hover:border-amber-500/50 hover:bg-amber-500/10"
                  >
                    <Icon name="editar" className="h-4 w-4" />
                    <span>{t("Editar refeição")}</span>
                  </button>
                  <button
                    onClick={() => setShowDeleteModal(true)}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 font-semibold text-red-400 transition-colors hover:border-red-400/50 hover:bg-red-500/10"
                  >
                    <Icon name="apagar" className="h-4 w-4" />
                    <span>{t("Eliminar refeição")}</span>
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* RSVP fixo no telemóvel */}
      {rsvp && (
        <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] z-40 border-t border-white/[0.06] bg-[#050505]/95 px-4 py-3 backdrop-blur md:bottom-0 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
          <div className="mx-auto max-w-5xl [&>div]:grid-cols-2">{rsvp}</div>
        </div>
      )}

      {/* Edit Modal */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} size="lg" ariaLabel={t("Editar Refeição")}>
            <div className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 px-6 py-4 rounded-t-xl border-b border-white/[0.06]">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-white/90">{t("Editar Refeição")}</h3>
                <button
                  onClick={() => setShowEditModal(false)}
                  className="text-gray-400 hover:text-white/50"
                >
                  <Icon name="fechar" className="h-5 w-5 !text-current" />
                </button>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-white/70 font-semibold mb-2 text-sm">{t("Data")}</label>
                <input
                  type="date"
                  value={editForm.mealDate}
                  onChange={(e) => setEditForm(prev => ({ ...prev, mealDate: e.target.value }))}
                  className="w-full px-4 py-3 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>
              <div>
                <label className="block text-white/70 font-semibold mb-2 text-sm">{t("Hora")}</label>
                <input
                  type="time"
                  value={editForm.mealTime}
                  onChange={(e) => setEditForm(prev => ({ ...prev, mealTime: e.target.value }))}
                  className="w-full px-4 py-3 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div>
                <label className="block text-white/70 font-semibold mb-2 text-sm">{t("Tipo de refeição")}</label>
                <select
                  value={editForm.mealType}
                  onChange={(e) => setEditForm(prev => ({ ...prev, mealType: e.target.value }))}
                  className="w-full px-4 py-3 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="pequeno-almoco">{t("Pequeno Almoço")}</option>
                  <option value="almoco">{t("Almoço")}</option>
                  <option value="brunch">{t("Brunch")}</option>
                  <option value="lanche">{t("Lanche")}</option>
                  <option value="jantar">{t("Jantar")}</option>
                  <option value="ceia">{t("Ceia")}</option>
                </select>
              </div>
              <div>
                <label className="block text-white/70 font-semibold mb-2 text-sm">{t("Duração (minutos)")}</label>
                <select
                  value={editForm.durationMinutes}
                  onChange={(e) => setEditForm(prev => ({ ...prev, durationMinutes: Number(e.target.value) }))}
                  className="w-full px-4 py-3 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value={30}>{t("30 minutos")}</option>
                  <option value={60}>{t("1 hora")}</option>
                  <option value={90}>{t("1.5 horas")}</option>
                  <option value={120}>{t("2 horas")}</option>
                  <option value={180}>{t("3 horas")}</option>
                  <option value={240}>{t("4 horas")}</option>
                </select>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-white/[0.06] flex justify-end space-x-3">
              <button
                onClick={() => setShowEditModal(false)}
                className="px-6 py-2.5 bg-white/[0.04] text-white/70 rounded-lg hover:bg-white/[0.06] transition-colors font-medium"
              >
                {t("Cancelar")}
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saving}
                className="px-6 py-2.5 bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:opacity-50 transition-colors font-medium"
              >
                {saving ? t('A guardar...') : t('Guardar alterações')}
              </button>
            </div>
        </Modal>


      {/* Delete Confirmation Modal */}
      <Modal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} size="sm" ariaLabel={t("Confirmar eliminação")}>
            <div className="p-6 text-center">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Icon name="apagar" className="h-6 w-6 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-white/90 mb-2">{t("Eliminar refeição?")}</h3>
              <p className="text-white/50 text-sm mb-6">
                {t("Esta ação irá eliminar a refeição e todas as participações associadas. Esta ação não pode ser desfeita.")}
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 px-6 py-2.5 bg-white/[0.04] text-white/70 rounded-lg hover:bg-white/[0.06] transition-colors font-medium"
                >
                  {t("Cancelar")}
                </button>
                <button
                  onClick={handleDelete}
                  className="flex-1 px-6 py-2.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium"
                >
                  {t('Eliminar')}
                </button>
              </div>
            </div>
        </Modal>

    </div>
    </ErrorBoundary>
  );
}