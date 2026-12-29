// components/ui/GoogleMapsModal.tsx
"use client";

import React, { useState } from 'react';
import { extractGoogleMapsData, isValidGoogleMapsUrl, GoogleMapsData, OSMService, formatPriceLevel } from '@/utils/googleMapsExtractor';
import Modal from '@/components/ui/Modal';
import ToviSpinner from '@/components/loading/ToviSpinner';
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts/LanguageContext';

interface GoogleMapsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: GoogleMapsData) => void;
}

export default function GoogleMapsModal({ isOpen, onClose, onSubmit }: GoogleMapsModalProps) {
  const [googleMapsUrl, setGoogleMapsUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [error, setError] = useState('');
  const [extractedData, setExtractedData] = useState<GoogleMapsData | null>(null);
  const [osmLoading, setOsmLoading] = useState(false);
  const [osmAddress, setOsmAddress] = useState<string | null>(null);
  const { t } = useLanguage();

  const handleExtract = async () => {
    setError('');
    setExtractedData(null);
    setOsmAddress(null);

    if (!googleMapsUrl.trim()) {
      setError(t('Por favor, insira uma URL do Google Maps'));
      return;
    }

    if (!isValidGoogleMapsUrl(googleMapsUrl)) {
      setError(t('URL inválida. Por favor, insira um link válido do Google Maps'));
      return;
    }

    setLoading(true);
    try {
      let urlToExtract = googleMapsUrl;
      
      // Step 1: Resolve short URL if needed
      const urlObj = new URL(googleMapsUrl);
      const isShortUrl = urlObj.hostname === 'maps.app.goo.gl' || 
                         urlObj.hostname === 'goo.gl';
      
      if (isShortUrl) {
        setLoadingStep(t('A resolver link...'));
        const resolveResponse = await fetch(
          `/api/resolve-google-maps-url?url=${encodeURIComponent(googleMapsUrl)}`
        );
        
        if (!resolveResponse.ok) {
          const errorData = await resolveResponse.json();
          throw new Error(errorData.error || t('Falha ao resolver o link curto'));
        }
        
        const { finalUrl } = await resolveResponse.json();
        urlToExtract = finalUrl;
      }
      
      // Step 2: Extract data from URL
      setLoadingStep(t('A extrair dados...'));
      const data = extractGoogleMapsData(urlToExtract);
      setExtractedData(data);

      // Step 3: Get address from OSM (reverse geocoding)
      if (data.latitude && data.longitude) {
        setLoadingStep(t('A buscar endereço...'));
        setOsmLoading(true);
        try {
          const address = await OSMService.getStreetAddress(data.latitude, data.longitude);
          setOsmAddress(address);
          if (address && !data.address) {
            setExtractedData(prev => ({
              ...prev!,
              address,
              location: address
            }));
          }
        } catch (osmError) {
          console.error('Erro ao buscar endereço via OSM:', osmError);
        } finally {
          setOsmLoading(false);
        }
      } else if (data.name && !data.latitude) {
        // Fallback: forward geocoding from place name
        setLoadingStep(t('A buscar localização...'));
        setOsmLoading(true);
        try {
          const geoResult = await OSMService.forwardGeocode(data.name);
          if (geoResult) {
            setExtractedData(prev => ({
              ...prev!,
              latitude: geoResult.latitude,
              longitude: geoResult.longitude,
              location: `${geoResult.latitude}, ${geoResult.longitude}`,
              address: geoResult.display_name
            }));
            setOsmAddress(geoResult.display_name);
          }
        } catch (geoError) {
          console.error('Erro no forward geocoding:', geoError);
        } finally {
          setOsmLoading(false);
        }
      }

      if (!data.name && !data.address && !data.latitude) {
        setError(t('Não foi possível extrair informações do link. Verifique se é um link válido do Google Maps.'));
      }
    } catch (err) {
      setError(t('Erro ao processar o link do Google Maps'));
      console.error(err);
    } finally {
      setLoading(false);
      setLoadingStep('');
    }
  };

  const handleConfirm = () => {
    if (extractedData) {
      onSubmit(extractedData);
      resetModal();
    }
  };

  const resetModal = () => {
    setGoogleMapsUrl('');
    setError('');
    setExtractedData(null);
    setOsmAddress(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={resetModal} size="lg" ariaLabel={t("Importar do Google Maps")}>
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-5 text-white sticky top-0 z-10">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <Icon name="mapa" className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold">{t("Importar do Google Maps")}</h2>
                <p className="text-amber-200 text-sm">{t("Extraia informações automaticamente")}</p>
              </div>
            </div>
            <button
              onClick={resetModal}
              className="text-amber-200 hover:text-white hover:bg-white/20 rounded-full p-1 transition-colors"
            >
              <Icon name="fechar" className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {!extractedData ? (
            <>
              {/* Instructions */}
              <div className="bg-amber-500/[0.08] border border-[var(--amber-200)] rounded-xl p-4 mb-6">
                <div className="flex items-start gap-3">
                  <div className="p-1 bg-[var(--amber-100)] rounded-lg flex-shrink-0">
                    <Icon name="pesquisa" className="h-4 w-4 text-[var(--amber-600)]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[var(--amber-900)] mb-2">{t("Como fazer:")}</h3>
                    <ol className="text-sm text-[var(--amber-800)] space-y-1">
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 bg-[var(--amber-600)] text-white rounded-full flex items-center justify-center text-xs font-medium">1</span>
                        {t("Abra o Google Maps no navegador ou app móvel")}
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 bg-[var(--amber-600)] text-white rounded-full flex items-center justify-center text-xs font-medium">2</span>
                        {t("Encontre e selecione o restaurante")}
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 bg-[var(--amber-600)] text-white rounded-full flex items-center justify-center text-xs font-medium">3</span>
                        {t("Partilhe ou copie o link (suporta links curtos de mobile)")}
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 bg-[var(--amber-600)] text-white rounded-full flex items-center justify-center text-xs font-medium">4</span>
                        {t('Cole aqui e clique em "Extrair"')}
                      </li>
                    </ol>
                    <p className="text-xs text-[var(--amber-700)] mt-2 flex items-center gap-1">
                      <Icon name="mapa" className="h-3 w-3" />
                      {t("Aceita links completos (google.com/maps) e links curtos (maps.app.goo.gl)")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Input URL */}
              <div className="mb-6">
                <label className="block text-white/80 font-semibold mb-3 flex items-center gap-2">
                  <Icon name="globo" className="h-4 w-4 text-[var(--amber-600)]" />
                  {t("Link do Google Maps")}
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={googleMapsUrl}
                    onChange={(e) => {
                      setGoogleMapsUrl(e.target.value);
                      setError('');
                    }}
                    placeholder={t("Link do Google Maps (ex: google.com/maps ou maps.app.goo.gl/...)")}
                    className="w-full px-4 py-3 pr-12 border-2 border-white/[0.08] rounded-xl focus:outline-none focus:border-[var(--amber-500)] focus:ring-2 focus:ring-[var(--amber-100)] transition-colors text-white/60"
                  />
                  {googleMapsUrl && (
                    <button
                      onClick={() => {
                        if (!navigator.clipboard || !navigator.clipboard.readText) {
                          setError(t('Recurso de clipboard não disponível neste navegador ou contexto não seguro.'));
                          return;
                        }
                        navigator.clipboard.readText().then(text => setGoogleMapsUrl(text)).catch(err => {
                          console.error('Erro ao acessar clipboard:', { message: err.message, name: err.name });
                          setError(t('Não foi possível acessar o clipboard. Verifique as permissões do navegador.'));
                        });
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/40"
                      title={t("Colar do clipboard")}
                    >
                      <Icon name="copiar" className="h-4 w-4" />
                    </button>
                  )}
                </div>
                  <p className="text-xs text-white/50 mt-2 flex items-center gap-1">
                    <Icon name="externo" className="h-3 w-3" />
                    {t("Cole o link do restaurante (completo ou curto)")}
                  </p>
              </div>

              {/* Error Message */}
              {error && (
                <div className="bg-red-500/[0.08] border border-[var(--red-200)] text-[var(--red-700)] p-4 rounded-xl mb-6 flex items-start gap-3">
                  <Icon name="alerta-circulo" className="h-5 w-5 text-[var(--red-500)] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">{t("Erro na extração")}</p>
                    <p className="text-sm mt-1">{error}</p>
                  </div>
                </div>
              )}

              {/* Extract Button */}
              <button
                onClick={handleExtract}
                disabled={loading || !googleMapsUrl.trim()}
                className="w-full px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 text-white rounded-xl hover:from-[var(--amber-600)] hover:to-[var(--amber-700)] disabled:from-[var(--gray-400)] disabled:to-[var(--gray-500)] disabled:cursor-not-allowed flex items-center justify-center gap-3 font-semibold transition-all shadow-md hover:shadow-lg"
              >
                {loading ? (
                  <>
                    <ToviSpinner className="h-5 w-5" />
                    {loadingStep || t("A processar...")}
                  </>
                ) : (
                  <>
                    <Icon name="raio" className="h-5 w-5" />
                    {t("Extrair Informações")}
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              {/* Success Message */}
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-green-500/[0.12] rounded-full mb-4">
                  <Icon name="ok-circulo" className="h-8 w-8 text-[var(--green-600)]" />
                </div>
                <h3 className="text-xl font-bold text-white/90 mb-2">{t("Informações extraídas!")}</h3>
                <p className="text-white/40">{t("Revise os dados antes de confirmar")}</p>
              </div>

              {/* Extracted Data Display */}
              <div className="space-y-4 mb-6">
                <div className="bg-gradient-to-r from-[var(--green-50)] to-[var(--emerald-50)] border border-[var(--green-200)] rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Icon name="ok-circulo" className="h-5 w-5 text-[var(--green-600)]" />
                    <p className="font-semibold text-green-400">{t("Dados extraídos com sucesso")}</p>
                  </div>

                  {extractedData.name && (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-white/60 mb-2 flex items-center gap-2">
                        <Icon name="pin" className="h-4 w-4 text-white/50" />
                        {t("Nome do Restaurante")}
                      </label>
                      <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-3">
                        <p className="text-white/90 font-medium">{extractedData.name}</p>
                      </div>
                    </div>
                  )}

                  {extractedData.latitude && extractedData.longitude && (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-white/60 mb-2 flex items-center gap-2">
                        <Icon name="navegar" className="h-4 w-4 text-[var(--blue-500)]" />
                        {t("Coordenadas GPS")}
                      </label>
                      <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-3">
                        <p className="text-white/90 text-sm font-mono">
                          {extractedData.latitude.toFixed(6)}, {extractedData.longitude.toFixed(6)}
                        </p>
                        <p className="text-xs text-white/50 mt-1">{t("Latitude, Longitude")}</p>
                      </div>
                    </div>
                  )}

                  {extractedData.price_level && (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-white/60 mb-2 flex items-center gap-2">
                        <Icon name="etiqueta" className="h-4 w-4 text-[var(--yellow-500)]" />
                        {t("Nível de Preço")}
                      </label>
                      <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-3">
                        <p className="text-white/90 text-sm">
                          {formatPriceLevel(extractedData.price_level)} ({extractedData.price_level}/4)
                        </p>
                      </div>
                    </div>
                  )}

                  {osmLoading && (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-white/60 mb-2 flex items-center gap-2">
                        <Icon name="casa-pin" className="h-4 w-4 text-[var(--purple-500)]" />
                        {t("Buscando endereço via OpenStreetMap...")}
                      </label>
                      <div className="bg-purple-500/[0.08] border border-[var(--purple-200)] rounded-lg p-3">
                        <div className="flex items-center gap-2">
                          <ToviSpinner className="h-4 w-4 text-[var(--purple-600)]" />
                          <span className="text-sm text-[var(--purple-700)]">{t("Buscando endereço...")}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {osmAddress && (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-white/60 mb-2 flex items-center gap-2">
                        <Icon name="casa-pin" className="h-4 w-4 text-[var(--purple-500)]" />
                        {t("Endereço Detalhado (OpenStreetMap)")}
                      </label>
                      <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-3">
                        <p className="text-white/90 text-sm">{osmAddress}</p>
                        <p className="text-xs text-white/50 mt-1">{t("Rua, número, bairro, cidade, código postal, estado, país")}</p>
                      </div>
                    </div>
                  )}

                  {extractedData.address && !osmAddress && (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-white/60 mb-2 flex items-center gap-2">
                        <Icon name="pin" className="h-4 w-4 text-white/50" />
                        {t("Endereço (Google Maps)")}
                      </label>
                      <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-3">
                        <p className="text-white/90 text-sm break-words">{extractedData.address}</p>
                      </div>
                    </div>
                  )}

                </div>

                {error && (
                  <div className="bg-yellow-500/[0.08] border border-[var(--yellow-200)] text-[var(--yellow-800)] p-4 rounded-xl flex items-start gap-3">
                    <Icon name="alerta-circulo" className="h-5 w-5 text-[var(--yellow-600)] flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium">{t("Aviso")}</p>
                      <p className="text-sm mt-1">{error}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setExtractedData(null);
                    setGoogleMapsUrl('');
                    setError('');
                    setOsmAddress(null);
                  }}
                  className="flex-1 px-4 py-3 border-2 border-white/[0.08] text-white/60 rounded-xl hover:bg-white/[0.03] hover:border-white/10 font-medium transition-all"
                >
                  {t("Tentar outro link")}
                </button>
                <button
                  onClick={handleConfirm}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-green-600 to-green-500 text-white rounded-xl hover:from-green-700 hover:to-green-600 font-semibold transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
                >
                  {t("Usar estas informações")}
                </button>
              </div>
            </>
          )}
        </div>
    </Modal>
  );
}
