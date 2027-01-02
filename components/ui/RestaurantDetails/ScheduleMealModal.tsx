"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/ui/Modal";
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { defaultMealTypes } from "@/hooks/forms/useMealScheduling";
import { useFormDraft } from "@/hooks/forms/useFormDraft";
import { toast } from "react-toastify";
import MealDetailsStep from "./steps/MealDetailsStep";
import ParticipantsStep from "./steps/ParticipantsStep";
import ConfirmStep from "./steps/ConfirmStep";
import { useAfterWrite } from '@/hooks/data/useAfterWrite';
import { useStableClientId } from '@/hooks/forms/useStableClientId';
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts/LanguageContext';

interface ScheduleMealModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurantName: string;
  restaurantId?: string;
}

interface MealDraft {
  step: number;
  participants: any[];
}

export default function ScheduleMealModal({
  isOpen,
  onClose,
  restaurantName,
  restaurantId,
}: ScheduleMealModalProps) {
  const { t } = useLanguage();
  const [currentStep, setCurrentStep] = useState(1);

  // Step 1: Details
  const [date, setDate] = useState("");
  const [time, setTime] = useState("19:00");
  const [duration, setDuration] = useState(90);
  const [mealType, setMealType] = useState("jantar");

  // Step 2: Participants
  const [participants, setParticipants] = useState<any[]>([]);

  // Step 3: Confirm
  const [googleCalendar, setGoogleCalendar] = useState(false);

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const mealTypes = useMemo(() => defaultMealTypes(t), [t]);

  const draftValue = useMemo(() => ({ step: currentStep, participants }), [currentStep, participants]);
  const { restore, discard } = useFormDraft<MealDraft>('schedule-meal', draftValue);

  useEffect(() => {
    const saved = restore();
    if (saved) {
      setCurrentStep(saved.step);
      setParticipants(saved.participants);
    }
  }, [restore]);

  const totalSteps = 3;

  const { user } = useAuthUser();
  const router = useRouter();
  const afterWrite = useAfterWrite();
  const { getClientId, clearClientId } = useStableClientId();

  const canProceed = () => {
    if (currentStep === 1) return date.length > 0 && time.length > 0;
    return true;
  };

  const goNext = () => {
    if (currentStep < totalSteps) setCurrentStep(currentStep + 1);
  };

  const goBack = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleSubmit = async () => {
    if (!restaurantId || !date || !time) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const participantIds = participants.map((p: any) => p.user_id);
      const contentKey = JSON.stringify({ restaurantId, date, time, mealType, duration, participantIds });
      const payload = {
        restaurantId,
        mealDate: date,
        mealTime: time,
        mealType,
        durationMinutes: duration,
        participantUserIds: participantIds,
        googleCalendar,
        id: getClientId(contentKey),
      };

      const response = await fetch("/api/meals/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const text = await response.text();
      let data: any;
      try {
        data = JSON.parse(text);
      } catch {
        console.error("Non-JSON response:", text);
        throw new Error(t("Resposta inválida do servidor"));
      }

      if (!response.ok || data.error) {
        throw new Error(data?.error || t("Erro ao agendar refeição"));
      }

      // Extract meal ID from response (handle both formats)
      const mealId = data?.data?.id || data?.id || data?.data?.meal?.id;

      toast.success(t("Refeição agendada com sucesso!"), {
        position: "top-right",
        autoClose: 4000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        theme: "dark",
      });

      clearClientId();
      void afterWrite('meal');
      discard();
      onClose();

      if (mealId) {
        router.push("/meals/" + mealId);
      }
    } catch (err: any) {
      const errorMsg = err.message || t("Erro ao agendar refeição");
      setSubmitError(errorMsg);
      toast.error(errorMsg, {
        position: "top-right",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        theme: "dark",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => { setCurrentStep(1); onClose(); }}
      size="md"
      ariaLabel={t("Agendar refeição")}
    >
      {/* Step indicator */}
      <div className="flex items-center justify-center gap-2 pt-2 pb-1">
        {Array.from({ length: totalSteps }, (_, i) => i + 1).map((step) => (
          <div
            key={step}
            className={"w-2 h-2 rounded-full transition-colors duration-200 " +
              (step === currentStep ? "bg-amber-500" :
               step < currentStep ? "bg-amber-500/40" : "bg-white/10")}
          />
        ))}
      </div>

      {/* Step title */}
      <div className="px-5 pt-3 pb-4 border-b border-white/0.06">
        <h2 className="text-base font-medium text-white/90">
          {currentStep === 1 && t("Detalhes da refeição")}
          {currentStep === 2 && t("Participantes")}
          {currentStep === 3 && t("Confirmar")}
        </h2>
      </div>

      {/* Step content */}
      <div className="px-5 py-4 overflow-y-auto overscroll-contain" style={{ maxHeight: "min(50vh, 360px)" }}>
        {currentStep === 1 && (
          <MealDetailsStep
            date={date}
            time={time}
            duration={duration}
            mealType={mealType}
            mealTypes={mealTypes}
            onChange={(field, value) => {
              if (field === "date") setDate(value as string);
              else if (field === "time") setTime(value as string);
              else if (field === "duration") setDuration(value as number);
              else if (field === "mealType") setMealType(value as string);
            }}
          />
        )}
        {currentStep === 2 && (
          <ParticipantsStep
            participants={participants}
            onAdd={(user) => setParticipants([...participants, user])}
            onRemove={(id) => setParticipants(participants.filter((p: any) => p.user_id !== id))}
            currentUserId={user?.id ?? ""}
          />
        )}
        {currentStep === 3 && (
          <ConfirmStep
            restaurantName={restaurantName}
            date={date}
            time={time}
            duration={duration}
            mealType={mealType}
            participantCount={participants.length}
            googleCalendar={googleCalendar}
            onToggleCalendar={() => setGoogleCalendar(!googleCalendar)}
          />
        )}
      </div>

      {/* Error message */}
      {submitError && (
        <div className="px-5 py-2 bg-red-500/10 border border-red-500/20 rounded-xl mb-3 mx-5">
          <p className="text-xs text-red-400">{submitError}</p>
        </div>
      )}

      {/* Navigation */}
      <div className="px-5 py-4 border-t border-white/0.06 flex gap-3">
        {currentStep > 1 && (
          <button
            onClick={goBack}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-white/60 hover:text-white/80 transition-colors bg-white/0.04 hover:bg-white/0.06"
          >
            <Icon name="fechar" className="h-4 w-4 rotate-180" />
            {t("Voltar")}
          </button>
        )}
        <button
          onClick={currentStep === totalSteps ? handleSubmit : goNext}
          disabled={!canProceed() || submitting}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-colors bg-amber-500 text-black hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {currentStep === totalSteps ? (submitting ? t("A agendar...") : t("Agendar")) : t("Próximo")}
          {currentStep < totalSteps && <Icon name="chevron-dir" className="h-4 w-4" />}
        </button>
      </div>
    </Modal>
  );
}
