'use client';
import { useLanguage } from '@/contexts/LanguageContext';
import React, { useState, useEffect, useRef } from 'react';
import ImageUploader from './ImageUploader';
import Image from 'next/image';
import Icon from '@/components/ui/icons/Icon';

/**
 * MenuManager component - simplified version using only standard React/Next.js
 * Supports up to 5 external links and 10 uploaded images
 */
export default function MenuManager({
  menuLinks = [],
  menuImages = [],
  onMenuLinksChange,
  onMenuImagesChange,
  disabled = false
}: {
  menuLinks?: string[];
  menuImages?: string[];
  onMenuLinksChange: (links: string[]) => void;
  onMenuImagesChange: (images: string[]) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  // Local state for managing images
  const [localImages, setLocalImages] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState('links');
  
  // Track if we need to notify parent about image changes
  const pendingImagesRef = useRef<string[] | null>(null);

  // Sync local images with parent only when parent images actually change
  useEffect(() => {
    const newImages = Array.isArray(menuImages) ? menuImages : [];
    setLocalImages(newImages);
  }, [menuImages]);

  // Notify parent of pending image changes
  useEffect(() => {
    if (pendingImagesRef.current) {
      onMenuImagesChange(pendingImagesRef.current);
      pendingImagesRef.current = null;
    }
  }, [localImages, onMenuImagesChange]);

  // Ensure menuLinks is always an array
  const safeMenuLinks = Array.isArray(menuLinks) ? menuLinks : [];
  
  // State for link input
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState('');

  // Validate URL format
  const validateUrl = (url: string) => {
    if (!url || url.trim() === '') return true;
    try {
      const parsedUrl = new URL(url);
      return ['http:', 'https:'].includes(parsedUrl.protocol);
    } catch {
      return false;
    }
  };

  // Add a new link
  const handleAddLink = () => {
    const trimmedLink = linkInput.trim();
    if (!trimmedLink) {
      setLinkError('Por favor, insira um link válido');
      return;
    }

    if (!validateUrl(trimmedLink)) {
      setLinkError('Por favor, insira um URL válido (começando com http:// ou https://)');
      return;
    }

    if (safeMenuLinks.length >= 5) {
      setLinkError('Máximo de 5 links permitidos');
      return;
    }

    if (safeMenuLinks.includes(trimmedLink)) {
      setLinkError('Este link já foi adicionado');
      return;
    }

    const newLinks = [...safeMenuLinks, trimmedLink];
    onMenuLinksChange(newLinks);
    setLinkInput('');
    setLinkError('');
  };

  // Remove a link
  const handleRemoveLink = (index: number) => {
    const newLinks = safeMenuLinks.filter((_, i) => i !== index);
    onMenuLinksChange(newLinks);
  };

  // Add an image using functional state update to avoid stale closure
  const handleImageUploaded = (imageUrl: string) => {
    setLocalImages(prevImages => {
      if (prevImages.length >= 10) {
        return prevImages; // Don't add more
      }
      const newImages = [...prevImages, imageUrl];
      // Store the new images to notify parent after render
      pendingImagesRef.current = newImages;
      return newImages;
    });
  };

  // Remove an image
  const handleRemoveImage = (index: number) => {
    setLocalImages(prevImages => {
      const newImages = prevImages.filter((_, i) => i !== index);
      pendingImagesRef.current = newImages;
      return newImages;
    });
  };

  // Handle Enter key in link input
  const handleLinkKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddLink();
    }
  };

  return (
    <div className="space-y-6">
      {/* Tabs Header */}
      <div className="flex border-b border-[var(--amber-200)] bg-[rgba(var(--amber-50),0.3)] rounded-t-lg">
        <button
          type="button"
          onClick={() => setActiveTab('links')}
          className={`flex items-center px-4 py-3 text-sm font-medium transition-all duration-200 ${
            activeTab === 'links'
              ? 'border-b-2 border-[var(--amber-500)] text-[var(--amber-700)] bg-[var(--card-bg)] rounded-t-lg'
              : 'text-[var(--gray-600)] hover:text-[var(--amber-600)] hover:bg-[rgba(var(--amber-50),0.5)]'
          }`}
        >
          <Icon name="globo" className="h-4 w-4 mr-2" />
          {t("Links Externos")}
          <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
            activeTab === 'links' ? 'bg-[var(--amber-100)] text-[var(--amber-700)]' : 'bg-[var(--gray-100)] text-[var(--gray-600)]'
          }`}>
            {safeMenuLinks.length}/5
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('images')}
          className={`flex items-center px-4 py-3 text-sm font-medium transition-all duration-200 ${
            activeTab === 'images'
              ? 'border-b-2 border-[var(--amber-500)] text-[var(--amber-700)] bg-[var(--card-bg)] rounded-t-lg'
              : 'text-[var(--gray-600)] hover:text-[var(--amber-600)] hover:bg-[rgba(var(--amber-50),0.5)]'
          }`}
        >
          <Icon name="imagem" className="h-4 w-4 mr-2" />
          {t("Imagens do Menu")}
          <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
            activeTab === 'images' ? 'bg-[var(--amber-100)] text-[var(--amber-700)]' : 'bg-[var(--gray-100)] text-[var(--gray-600)]'
          }`}>
            {localImages.length}/10
          </span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="bg-[var(--card-bg)] rounded-b-lg border border-t-0 border-[var(--amber-200)] p-6">
        {/* Links Tab */}
        {activeTab === 'links' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <input
                  type="url"
                  value={linkInput}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setLinkInput(e.target.value);
                    if (linkError) setLinkError('');
                  }}
                  onKeyPress={handleLinkKeyPress}
                  placeholder={t("https://exemplo.com/menu")}
                  className="w-full px-4 py-3 border border-[var(--gray-300)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--amber-500)] focus:border-[var(--amber-500)] transition-all"
                  disabled={disabled || safeMenuLinks.length >= 5}
                />
                {linkError && (
                  <p className="mt-2 text-sm text-[var(--red-600)] flex items-center">
                    <Icon name="alerta-circulo" className="h-4 w-4 mr-1" />
                    {linkError}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleAddLink}
                disabled={disabled || safeMenuLinks.length >= 5 || !linkInput.trim()}
                className="flex items-center justify-center px-6 py-3 bg-[var(--amber-500)] text-[var(--primary-foreground)] rounded-lg hover:bg-[var(--amber-600)] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-sm hover:shadow-md"
              >
                <Icon name="mais" className="h-4 w-4 mr-2" />
                {t("Adicionar Link")}
              </button>
            </div>

            {/* Links List */}
            {safeMenuLinks.length > 0 ? (
              <div className="space-y-3">
                {safeMenuLinks.map((link, index) => (
                  <div key={index} className="flex items-center gap-3 p-4 bg-[var(--gray-50)] rounded-lg border border-[var(--gray-200)] hover:border-[var(--amber-200)] transition-colors">
                    <Icon name="ligacao" className="h-5 w-5 text-[var(--amber-500)] flex-shrink-0" />
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-[var(--blue-600)] hover:text-[var(--blue-800)] hover:underline truncate font-medium"
                    >
                      {link}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveLink(index)}
                      className="flex items-center justify-center p-2 text-[var(--red-500)] hover:text-[var(--red-700)] hover:bg-[var(--red-50)] rounded-lg transition-all duration-200"
                      title={t('Remover link')}
                    >
                      <Icon name="fechar" className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 px-6 bg-[rgba(var(--amber-50),0.5)] rounded-xl border-2 border-dashed border-[var(--amber-200)]">
                <Icon name="globo" className="h-8 w-8 mx-auto text-[var(--amber-400)] mb-3" />
                <h3 className="text-lg font-semibold text-[var(--amber-800)] mb-2">{t('Nenhum link adicionado')}</h3>
                <p className="text-sm text-[var(--amber-600)]">{t('Adicione links externos para menus do restaurante')}</p>
              </div>
            )}
          </div>
        )}

        {/* Images Tab */}
        {activeTab === 'images' && (
          <div className="space-y-4">
            {/* Image Uploader */}
            {localImages.length < 10 && !disabled && (
              <ImageUploader
                onImageUploaded={handleImageUploaded}
                maxFiles={10 - localImages.length}
              />
            )}

            {/* Images Grid */}
            {localImages.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {localImages.map((imageUrl, index) => (
                  <div key={index} className="relative group">
                    <div className="aspect-square relative rounded-xl overflow-hidden border border-[var(--gray-200)] shadow-sm hover:shadow-md transition-all duration-200">
                      <Image
                        src={imageUrl}
                        alt={t("Menu {n}", { n: index + 1 })}
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(index)}
                      className="absolute top-2 right-2 p-1.5 bg-[var(--red-500)] text-[var(--primary-foreground)] rounded-full opacity-0 group-hover:opacity-100 transition-all duration-200 hover:bg-[var(--red-600)] shadow-lg"
                      title={t('Remover imagem')}
                    >
                      <Icon name="fechar" className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 px-6 bg-[rgba(var(--amber-50),0.5)] rounded-xl border-2 border-dashed border-[var(--amber-200)]">
                <Icon name="imagem" className="h-8 w-8 mx-auto text-[var(--amber-400)] mb-3" />
                <h3 className="text-lg font-semibold text-[var(--amber-800)] mb-2">{t('Nenhuma imagem adicionada')}</h3>
                <p className="text-sm text-[var(--amber-600)]">{t('Faça upload de imagens dos menus do restaurante')}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="text-xs text-[var(--gray-500)] text-center space-y-1 bg-[var(--gray-50)] p-3 rounded-lg">
        <p>{t("• Links externos: {count}/5 máximo", { count: safeMenuLinks.length })}</p>
        <p>{t("• Imagens do menu: {count}/10 máximo", { count: localImages.length })}</p>
        <p>{t("• Menus são opcionais - você pode adicionar links, imagens ou ambos")}</p>
      </div>
    </div>
  );
}