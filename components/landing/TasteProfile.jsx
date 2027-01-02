'use client';
import { useState } from 'react';
import { useLanguage } from '@/contexts';

function message(n, t) {
  if (n === 0) return t("Escolhe pelo menos um sabor.");
  if (n === 1) return t("Excelente escolha! Vamos mostrar-te os melhores.");
  if (n === 2) return t("Combinação interessante! Temos sugestões para ti.");
  return t("Paladar eclético! Vamos surpreender-te.");
}

export default function TasteProfile() {
  const { t } = useLanguage();
  const [selected, setSelected] = useState([]);
  const tastes = [
    { id: 'savory', label: t("Salgado") },
    { id: 'sweet', label: t("Doce") },
    { id: 'spicy', label: t("Picante") },
    { id: 'fresh', label: t("Fresco") },
    { id: 'umami', label: t("Umami") },
    { id: 'smoky', label: t("Defumado") },
  ];
  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((taste) => taste !== id) : [...prev, id]));

  return (
    <div className="max-w-2xl">
      <h2 id="taste-h" className="text-3xl md:text-5xl font-semibold text-[var(--foreground)] tracking-tighter">
        {t("Qual é o teu")} <span className="text-[var(--primary)]">{t("paladar")}</span>?
      </h2>
      <p className="text-[var(--foreground-secondary)] mt-4 mb-6">
        {t("Escolhe os sabores que te definem. Usamos isto para afinar as sugestões.")}
      </p>
      <div className="flex flex-wrap gap-3" role="group" aria-label={t("Sabores")}>
        {tastes.map((taste) => {
          const on = selected.includes(taste.id);
          return (
            <button
              key={taste.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(taste.id)}
              className={`px-5 rounded-full min-h-[44px] border transition-colors duration-150 ${
                on
                  ? 'bg-amber-500/15 border-[var(--primary)] text-[var(--primary-hover)]'
                  : 'border-white/[0.08] text-[var(--foreground)] hover:border-amber-500/40'
              }`}
            >
              {taste.label}
            </button>
          );
        })}
      </div>
      <p className="mt-4 min-h-6 text-[var(--foreground-secondary)]" aria-live="polite">
        {message(selected.length, t)}
      </p>
    </div>
  );
}