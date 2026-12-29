'use client';

import type { IconName } from '@/components/ui/icons/names';
import AppIcon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts';

export interface WizardStep {
  id: number;
  label: string;
  icon?: IconName;
}

interface FormStepperProps {
  steps: WizardStep[];
  currentStep: number;
  onStepClick: (step: number) => void;
}

export function FormStepper({ steps, currentStep, onStepClick }: FormStepperProps) {
  const { t } = useLanguage();
  const current = steps.find((s) => s.id === currentStep);

  return (
    <div className="mb-6">
      <p className="text-sm font-medium text-[var(--foreground)] mb-3" aria-live="polite">
        {t('Passo {step} de {total} · {label}', { step: currentStep, total: steps.length, label: current?.label ?? '' })}
      </p>
      <div className="h-1 bg-white/[0.06] rounded-full mb-3 overflow-hidden" aria-hidden="true">
        <div
          className="h-full bg-[var(--primary)] rounded-full transition-[width] duration-500"
          style={{ width: `${((currentStep - 1) / Math.max(steps.length - 1, 1)) * 100}%` }}
        />
      </div>
      <div className="flex justify-between">
        {steps.map((step) => {
          const isActive = step.id === currentStep;
          const isCompleted = step.id < currentStep;
          const stepIcon = step.icon;
          const tone = isActive
            ? 'bg-[var(--primary)] text-black'
            : isCompleted
              ? 'bg-emerald-500/20 text-emerald-400'
              : 'bg-white/[0.03] border border-white/[0.08] text-[var(--foreground-muted)]';

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onStepClick(step.id)}
              aria-current={isActive ? 'step' : undefined}
              aria-label={t('Passo {step}: {label}', { step: step.id, label: step.label })}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <span className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${tone}`}>
                {isCompleted ? (
                  <AppIcon name="visto" className="w-4 h-4" />
                ) : stepIcon ? (
                  <AppIcon name={stepIcon} className="w-4 h-4" />
                ) : (
                  <span className="text-sm font-semibold">{step.id}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface WizardNavProps {
  currentStep: number;
  totalSteps: number;
  onPrevious: () => void;
  onNext: () => void;
  onCancel?: () => void;
  submitLabel: string;
  saving?: boolean;
}

/** Barra de ações fixa acima da barra inferior em mobile; inline em md+. */
export function WizardNav({ currentStep, totalSteps, onPrevious, onNext, onCancel, submitLabel, saving }: WizardNavProps) {
  const { t } = useLanguage();
  const isLast = currentStep === totalSteps;
  const ghost =
    'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 text-sm font-medium text-[var(--foreground-secondary)] hover:text-[var(--foreground)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors';
  const primary =
    'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 bg-[var(--primary)] text-black text-sm font-semibold rounded-full hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-50';

  return (
    <div className="fixed inset-x-0 z-30 border-t border-white/[0.08] bg-[var(--background)] px-4 py-2.5 bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] md:static md:z-auto md:border-0 md:bg-transparent md:p-0 md:pt-4">
      <div className="flex items-center justify-between gap-2 max-w-3xl mx-auto md:max-w-none">
        <div className="flex items-center">
          {onCancel && (
            <button type="button" onClick={onCancel} className={ghost}>
              {t('Cancelar')}
            </button>
          )}
          <button type="button" onClick={onPrevious} disabled={currentStep === 1} className={ghost}>
            <AppIcon name="chevron-esq" className="w-4 h-4" />
            {t('Anterior')}
          </button>
        </div>
        {/* keys distintas: sem elas o React reaproveita o nó e o clique em «Seguinte» submete */}
        {isLast ? (
          <button key="submit" type="submit" disabled={saving} className={primary}>
            <AppIcon name="guardar" className="w-4 h-4" />
            {saving ? t('A guardar...') : submitLabel}
          </button>
        ) : (
          <button key="next" type="button" onClick={onNext} className={primary}>
            {t('Seguinte')}
            <AppIcon name="chevron-dir" className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
