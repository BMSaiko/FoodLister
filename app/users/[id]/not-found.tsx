'use client';

import Link from 'next/link';
import { useSmartBackNavigation } from '@/hooks/navigation/useSmartBackNavigation';
import AppIcon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts';

const ProfileNotFoundPage = () => {
  const { t } = useLanguage();

  // Smart back navigation
  const { navigateBack } = useSmartBackNavigation({
    fallbackRoute: '/restaurants',
    userContext: 'anonymous'
  });

  const handleGoBack = () => {
    navigateBack();
  };

  return (
    <div className="min-h-page bg-gradient-to-br from-amber-900/20 via-orange-900/10 to-yellow-900/15">

      <div className="container mx-auto px-4 py-12">
        <div className="max-w-2xl mx-auto text-center">
          {/* Icon Section */}
          <div className="mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-full shadow-lg mx-auto mb-6">
              <AppIcon name="escudo" className="h-10 w-10 text-amber-600" />
            </div>
          </div>

          {/* Main Content */}
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-800 mb-4">
            {t("Perfil não disponível")}
          </h1>

          <p className="text-lg text-gray-600 mb-8 leading-relaxed">
            {t("O perfil que procuras não está disponível.")}
          </p>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={handleGoBack}
              className="flex items-center gap-2 px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <AppIcon name="seta-esq" className="h-4 w-4" />
              <span>{t("Voltar")}</span>
            </button>
            
            <Link
              href="/restaurants"
              className="flex items-center gap-2 px-6 py-3 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors"
            >
              <span>{t("Explorar Restaurantes")}</span>
            </Link>

            <Link
              href="/auth/signin"
              className="flex items-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              <span>{t("Fazer Login")}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileNotFoundPage;