import React from "react";
import Link from "next/link";
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts/LanguageContext';

interface ListsSectionProps {
  lists: any[];
}

export default function ListsSection({ lists }: ListsSectionProps) {
  const { t } = useLanguage();
  if (!lists || lists.length === 0) return null;

  return (
    <section className="mb-6">
      <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/45 mb-4">{t("Listas")}</h2>
      <div className="space-y-2">
        {lists.map((list) => (
          <Link
            key={list.id}
            href={"/lists/" + (list.slug || list.id)}
            className="flex items-center gap-3 p-4 bg-white/[0.03] rounded-2xl ring-1 ring-white/[0.06] hover:bg-white/[0.05] transition-colors duration-150"
          >
            <div className="bg-amber-500/10 rounded-xl p-2.5 flex-shrink-0">
              <Icon name="lista-ok" className="h-5 w-5 text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white/80 truncate">{list.name}</p>
              {list.description && (
                <p className="text-xs text-white/40 truncate mt-0.5">{list.description}</p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
