"use client";

import { TooltipFast } from "@/components/ui/Tooltip";
import React from "react";
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts';
import { localeForLang, type LanguageCode } from '@/libs/languages';

interface ConfirmStepProps {
  restaurantName: string;
  date: string;
  time: string;
  duration: number;
  mealType: string;
  participantCount: number;
  googleCalendar: boolean;
  onToggleCalendar: () => void;
}

function formatDate(dateStr: string, lang: LanguageCode): string {
  if (!dateStr) return "Data não definida";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString(localeForLang(lang), { day: "numeric", month: "long", year: "numeric" });
}

function formatDuration(mins: number): string {
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h${m}min` : `${h}h`;
  }
  return `${mins}min`;
}

export default function ConfirmStep({
  restaurantName,
  date,
  time,
  duration,
  mealType,
  participantCount,
  googleCalendar,
  onToggleCalendar,
}: ConfirmStepProps) {
  const { lang, t } = useLanguage();
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-medium text-white/80 mb-4">{t("Confirmar detalhes")}</h3>

        <div className="space-y-3 bg-white/0.02 rounded-xl p-4 border border-white/0.06">
          <div className="flex items-center gap-3">
            <Icon name="restaurantes" className="h-4 w-4 text-amber-400 flex-shrink-0" />
            <span className="text-sm text-white/85">{restaurantName}</span>
          </div>

          <div className="flex items-center gap-3">
            <Icon name="calendario" className="h-4 w-4 text-white/30 flex-shrink-0" />
            <span className="text-sm text-white/70">{formatDate(date, lang)}</span>
          </div>

          <div className="flex items-center gap-3">
            <Icon name="horario" className="h-4 w-4 text-white/30 flex-shrink-0" />
            <span className="text-sm text-white/70">{time} ({formatDuration(duration)})</span>
          </div>

          <div className="flex items-center gap-3">
            <Icon name="utilizadores" className="h-4 w-4 text-white/30 flex-shrink-0" />
            <span className="text-sm text-white/70">{participantCount} {participantCount !== 1 ? t("participantes") : t("participante")}</span>
          </div>

          {mealType && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-white/40">{t("Tipo:")}</span>
              <span className="text-xs text-white/60 bg-white/0.04 px-2 py-0.5 rounded-full">{mealType}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between bg-white/0.02 rounded-xl p-4 border border-white/0.06">
        <div>
          <p className="text-sm text-white/70">{t("Adicionar ao Google Calendar")}</p>
          <p className="text-xs text-white/30">{t("Criar evento automaticamente")}</p>
        </div>
        <TooltipFast content={t("Toggle Google Calendar")}>
<button
          onClick={onToggleCalendar}
          className={"relative w-11 h-6 rounded-full transition-colors duration-200 " +
            (googleCalendar ? "bg-amber-500" : "bg-white/10")}
          aria-label={t("Toggle Google Calendar")}
        >
          <span
            className={"absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 " +
              (googleCalendar ? "translate-x-5" : "translate-x-0.5")}
          />
        </button>
</TooltipFast>
      </div>
    </div>
  );
}
