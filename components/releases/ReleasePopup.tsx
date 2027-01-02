'use client';

import { blockOfflineNavigation } from '@/libs/network/navigationGuard';
import { usePathname, useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import useUnseenRelease from '@/hooks/releases/useUnseenRelease';

const EXCLUDED = ['/auth', '/subscribe', '/checkout', '/novidades'];

/** O popup só aparece fora de autenticação, checkout e das próprias novidades. */
export function isPopupRoute(path: string | null): boolean {
  if (!path) return false;
  return !EXCLUDED.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Popup «Há novidades»: uma vez por release (o estado visto vive no hook). */
export default function ReleasePopup() {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const { notifyRelease, markSeen } = useUnseenRelease();

  if (!notifyRelease || !isPopupRoute(pathname)) return null;

  const dismiss = () => void markSeen(notifyRelease.version);
  const open = () => {
    dismiss();
    if (!blockOfflineNavigation(`/novidades/${notifyRelease.version}`)) router.push(`/novidades/${notifyRelease.version}`);
  };

  return (
    <div
      role="status"
      className="fixed left-3 right-3 bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] z-[700] rounded-2xl border border-white/[0.08] bg-[var(--card-bg)]/95 p-4 shadow-lg backdrop-blur-2xl md:left-auto md:right-4 md:bottom-4 md:w-80"
    >
      <p className="text-xs font-bold uppercase tracking-wider text-amber-500">{t('Há novidades')}</p>
      <h2 className="mt-1 text-lg font-semibold text-white">
        {t('Versão')} {notifyRelease.version}
      </h2>
      <p className="mt-1 text-sm text-white/60">{notifyRelease.title}</p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={dismiss}
          className="flex-1 rounded-[10px] border border-white/10 px-3.5 py-2 text-sm text-white/60 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
        >
          {t('Agora não')}
        </button>
        <button
          type="button"
          onClick={open}
          className="flex-1 rounded-[10px] bg-amber-500 px-3.5 py-2 text-sm font-semibold text-black hover:bg-amber-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
        >
          {t('Ver novidades')}
        </button>
      </div>
    </div>
  );
}
