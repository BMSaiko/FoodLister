'use client';

import Link from 'next/link';
import { useSmartBackNavigation } from '@/hooks/navigation/useSmartBackNavigation';
import AppIcon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts';

const UserErrorPage = ({ error, reset }: { error: Error; reset: () => void }) => {
  const { t } = useLanguage();

  // Smart back navigation
  const { navigateBack } = useSmartBackNavigation({
    fallbackRoute: '/restaurants',
    userContext: 'anonymous'
  });

  const handleRefresh = () => {
    reset();
  };

  const handleGoBack = () => {
    navigateBack();
  };

  return (
    <div className="min-h-page bg-gradient-to-br from-red-900/20 via-orange-900/15 to-yellow-900/15">

      <div className="container mx-auto px-4 py-12">
        <div className="max-w-2xl mx-auto text-center">
          {/* Icon Section */}
          <div className="mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-full shadow-lg mx-auto mb-6">
              <AppIcon name="alerta" className="h-10 w-10 text-red-600" />
            </div>
          </div>

          {/* Main Content */}
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-800 mb-4">
            {t("Erro ao Carregar Perfil")}
          </h1>

          <p className="text-lg text-gray-600 mb-8 leading-relaxed">
            {t("Ocorreu um erro inesperado ao tentar carregar este perfil. Isso pode ser causado por:")}
          </p>

          {/* Error Reasons */}
          <div className="bg-white rounded-2xl shadow-lg p-8 mb-8 text-left">
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <AppIcon name="alerta" className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
                <span className="text-gray-700">
                  <strong>{t("Problemas de ligação:")}</strong> {t("Verifica a tua ligação com a internet")}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <AppIcon name="alerta" className="h-5 w-5 text-orange-500 mt-0.5 flex-shrink-0" />
                <span className="text-gray-700">
                  <strong>{t("Erro no servidor:")}</strong> {t("Tenta novamente em alguns minutos")}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <AppIcon name="alerta" className="h-5 w-5 text-yellow-500 mt-0.5 flex-shrink-0" />
                <span className="text-gray-700">
                  <strong>{t("Dados corrompidos:")}</strong> {t("Ocorreu um erro ao processar os dados")}
                </span>
              </li>
            </ul>
          </div>

          {/* Error Details */}
          {process.env.NODE_ENV === 'development' && error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-8 text-left">
              <h3 className="text-sm font-semibold text-red-800 mb-2">{t("Detalhes do Erro (Desenvolvimento):")}</h3>
              <p className="text-sm text-red-700 font-mono">{error.message}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={handleRefresh}
              className="flex items-center gap-2 px-6 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
            >
              <AppIcon name="atualizar" className="h-4 w-4" />
              <span>{t("Tentar Novamente")}</span>
            </button>
            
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
              <AppIcon name="inicio" className="h-4 w-4" />
              <span>{t("Explorar Restaurantes")}</span>
            </Link>
          </div>

          {/* Additional Info */}
          <div className="mt-8 text-sm text-gray-500">
            <p>
              {t("Se o problema persistir, por favor entre em contato com o suporte técnico ou tente acessar o perfil mais tarde.")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserErrorPage;