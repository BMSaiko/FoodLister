'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useLanguage } from '@/contexts';

interface NotFoundPageProps {
  profile?: boolean;
}

export default function NotFoundPage({ profile }: NotFoundPageProps) {
  const { t } = useLanguage();
  return (
    <main
      className="min-h-[70dvh] bg-[var(--background)] grid place-items-center px-4 py-16"
      style={{ backgroundImage: "radial-gradient(600px 300px at 50% 0, rgba(245,158,11,.08), transparent)" }}
    >
      <div className="w-full max-w-[440px] text-center">
        <Image src="/mascot/tovi-surpreendida.svg" alt="" width={96} height={96} className="block w-[96px] h-[96px] mx-auto mb-4" />
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-white mb-2">
          {profile ? t('Perfil não disponível') : t('Página não encontrada')}
        </h1>
        <p className="text-sm text-white/45 mb-6">
          {profile ? t('O perfil que procuras não está disponível.') : t('A página que procuras não existe ou foi movida.')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full border border-white/[0.1] bg-white/[0.06] text-sm font-medium text-white/85 hover:bg-white/[0.12] transition-colors"
          >
            {t('Voltar à home')}
          </Link>
          <Link
            href="/restaurants"
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[var(--primary)] text-black text-sm font-semibold hover:bg-[var(--primary-hover)] transition-colors"
          >
            {t('Explorar restaurantes')}
          </Link>
        </div>
      </div>
    </main>
  );
}