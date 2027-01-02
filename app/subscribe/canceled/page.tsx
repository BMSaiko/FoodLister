'use client';

import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { usePageTitle } from "@/hooks/usePageTitle";
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from "@/contexts";

export default function SubscribeCanceledPage() {
  usePageTitle("Subscrição cancelada - FoodLister");
  const { t } = useLanguage();
  return (
    <div className="min-h-page bg-[var(--background)]">
      <Container variant="narrow" className="py-16">
        <div className="card p-8 text-center max-w-md mx-auto">
          <div className="w-16 h-16 bg-[var(--error-light)] rounded-full flex items-center justify-center mx-auto mb-6">
            <Icon name="erro-circulo" className="h-10 w-10 text-[var(--error)]" />
          </div>
          <h1 className="text-2xl font-bold text-white/90 mb-2">{t("Pagamento Cancelado")}</h1>
          <p className="text-white/70 mb-6">
            {t("O processo de pagamento foi cancelado. Podes tentar novamente quando quiseres.")}
          </p>
          <div className="space-y-3">
            <Link
              href="/pricing"
              className="btn btn-primary w-full"
            >
              {t("Ver Planos")}
            </Link>
            <Link
              href="/"
              className="btn btn-ghost w-full"
            >
              {t("Voltar ao Início")}
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
