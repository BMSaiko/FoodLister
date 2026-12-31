'use client';
import { useLanguage } from '@/contexts/LanguageContext';
import React, { useState, useEffect } from 'react';
import { Review, ReviewFormData } from '@/libs/types';
import FormField from '@/components/ui/common/FormField';
import FormActions from '@/components/ui/common/FormActions';
import { useSubmitGuard } from '@/hooks/forms/useSubmitGuard';
import { toast } from 'react-toastify';
import RestaurantImageManager from '@/components/ui/RestaurantManagement/RestaurantImageManager';
import MentionInput from '@/components/ui/common/MentionInput';
import Icon from '@/components/ui/icons/Icon';
import { REVIEW_COMMENT_MAX } from '@/libs/text-limits';

interface ReviewFormProps {
  restaurantId: string;
  onReviewSubmitted: (review: Review) => void;
  onCancel: () => void;
  isEditing?: boolean;
  initialReview?: Review;
}

export default function ReviewForm({
  restaurantId,
  onReviewSubmitted,
  onCancel,
  isEditing = false,
  initialReview
}: ReviewFormProps) {
  const { t } = useLanguage();
  const [formData, setFormData] = useState<ReviewFormData>({
    rating: initialReview?.rating || 0,
    comment: initialReview?.comment || '',
    amount_spent: initialReview?.amount_spent || undefined,
    images: initialReview?.images || []
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Update form data when initialReview changes (for editing)
  useEffect(() => {
    if (initialReview) {
      setFormData({
        rating: initialReview.rating,
        comment: initialReview.comment || '',
        amount_spent: initialReview.amount_spent || undefined,
        images: initialReview.images || []
      });
    }
  }, [initialReview]);

  const handleRatingClick = (rating: number) => {
    setFormData(prev => ({ ...prev, rating }));
    setErrors(prev => ({ ...prev, rating: '' }));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    if (name === 'amount_spent') {
      // Only allow numeric values for amount spent
      const numericValue = value === '' ? undefined : parseFloat(value);
      setFormData(prev => ({ ...prev, [name]: numericValue }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.rating || formData.rating < 1 || formData.rating > 5) {
      newErrors.rating = t('Por favor, seleciona uma classificação de 1 a 5 estrelas');
    }

    if (formData.amount_spent !== undefined && formData.amount_spent !== null && (formData.amount_spent <= 0 || isNaN(formData.amount_spent))) {
      newErrors.amount_spent = t('O valor gasto deve ser maior que 0');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const guard = useSubmitGuard(async (values: ReviewFormData) => {
    const endpoint = isEditing && initialReview
      ? `/api/reviews/${initialReview.id}`
      : `/api/reviews`;

    const method = isEditing ? 'PUT' : 'POST';

    const requestBody = isEditing
      ? {
          rating: values.rating,
          comment: values.comment || null,
          amount_spent: values.amount_spent || null,
          images: values.images || []
        }
      : {
          restaurant_id: restaurantId,
          rating: values.rating,
          comment: values.comment || null,
          amount_spent: values.amount_spent || null,
          images: values.images || []
        };

    const response = await fetch(endpoint, {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorData = await response.json();
      const errorMessage = errorData.details
        ? `${errorData.error}: ${errorData.details}`
        : (errorData.error || errorData.message || JSON.stringify(errorData) || 'Failed to submit review');
      throw new Error(errorMessage);
    }

    const result = await response.json();

    if (!result.review) {
      throw new Error('Invalid response format');
    }

    onReviewSubmitted(result.review);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      await guard.submit(formData, JSON.stringify(formData));
    } catch (error) {
      console.error('Error submitting review:', error);

      toast.error(
        isEditing
          ? 'Erro ao atualizar avaliação. Tenta novamente.'
          : 'Erro ao enviar avaliação. Tenta novamente.',
        {
          position: "top-center",
          autoClose: 4000,
          hideProgressBar: false,
          closeOnClick: true,
          pauseOnHover: true,
          draggable: true,
          theme: "light",
          className: "text-sm sm:text-base"
        }
      );
    }
  };

  const handleCancel = () => {
    // Reset form data to initial state
    if (initialReview) {
      setFormData({
        rating: initialReview.rating,
        comment: initialReview.comment || '',
        amount_spent: initialReview.amount_spent || undefined,
        images: initialReview.images || []
      });
    } else {
      setFormData({
        rating: 0,
        comment: '',
        amount_spent: undefined,
        images: []
      });
    }
    setErrors({});
    onCancel();
  };

  return (
    <div className="rounded-2xl p-5 border border-amber-500/35 bg-white/[0.03]">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-[var(--gray-800)]">
          {isEditing ? t('Editar Avaliação') : t('Avaliar Restaurante')}
        </h3>
        <button
          onClick={handleCancel}
          className="p-1 hover:bg-[var(--gray-100)] rounded-full transition-colors"
          title={t('Cancelar')}
        >
          <Icon name="fechar" className="h-5 w-5 text-[var(--gray-500)]" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Rating Field */}
        <div>
          <label className="block text-sm font-medium text-[var(--gray-700)] mb-3">
            {t("Classificação")} <span className="text-[var(--red-500)]">*</span>
          </label>
          <div className="flex items-center gap-2">
            {Array.
  from({ length: 5 }, (_, i) => {
              const starValue = i + 1;
              const isActive = formData.rating >= starValue;
              
              return (
                <button
                  key={starValue}
                  type="button"
                  onClick={() => handleRatingClick(starValue)}
                  className={`transition-all duration-200 ${
                    isActive 
                      ? 'text-[var(--amber-400)] hover:text-[var(--amber-500)]' 
                      : 'text-[var(--gray-300)] hover:text-[var(--amber-300)]'
                  }`}
                  title={starValue > 1 ? t("Classificar {n} estrelas", { n: starValue }) : t("Classificar {n} estrela", { n: starValue })}
                >
                  <Icon name="estrela" 
                    className={`h-8 w-8 sm:h-10 w-10 ${
                      isActive ? 'fill-current' : 'stroke-current'
                    }`} 
                  />
                </button>
              );
            })}
            <span className="ml-4 text-sm text-[var(--gray-600)] font-medium">
              {formData.rating > 0 ? `${formData.rating}/5` : t('Seleciona uma classificação')}
            </span>
          </div>
          {errors.rating && (
            <p className="mt-2 text-sm text-[var(--red-600)]">{errors.rating}</p>
          )}
        </div>

        {/* Comment Field */}
        <label className="block text-sm font-medium text-[var(--gray-300)] mb-1">{t("Comentário")}</label>
        <MentionInput
          value={formData.comment || ''}
          onChange={(v: string) => setFormData(prev => ({ ...prev, comment: v }))}
          placeholder={t('Partilha a tua experiência (escreve @ para mencionar)')}
          rows={4}
          maxLength={REVIEW_COMMENT_MAX}
          className="w-full px-3.5 py-2.5 rounded-lg border border-white/[0.1] bg-white/[0.04] text-white/90 placeholder:text-white/30 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
        />
        <p className="mt-1 text-xs text-white/40">{t('Descreve a tua visita e menciona users com @')}</p>

        {/* Amount Spent Field */}
        <FormField
          label={t('Valor Gasto')}
          name="amount_spent"
          type="number"
          value={formData.amount_spent !== undefined ? formData.amount_spent.toString() : ''}
          onChange={handleInputChange}
          placeholder="0.00"
          icon="preco"
          helperText="Valor total gasto na visita (opcional)"
        />
        {errors.amount_spent && (
          <p className="mt-2 text-sm text-[var(--red-600)]">{errors.amount_spent}</p>
        )}

        {/* Images (T42): up to 5 experience photos */}
        <div>
          <label className="block text-sm font-medium text-[var(--gray-700)] mb-3">
            {t("Fotos da experiência")} <span className="text-[var(--gray-500)] font-normal">{t("(até 5, opcional)")}</span>
          </label>
          <RestaurantImageManager
            images={formData.images || []}
            max={5}
            label={t('Fotos da experiência')}
            variant="review"
            displayImageIndex={0}
            onImagesChange={(images) => setFormData(prev => ({ ...prev, images }))}
            onDisplayImageIndexChange={() => {}}
          />
        </div>

        {/* Form Actions */}
        <FormActions
          onCancel={handleCancel}
          onSubmit={handleSubmit}
          submitText={isEditing ? t('Atualizar Avaliação') : t('Enviar Avaliação')}
          cancelText={t('Cancelar')}
          loading={guard.isSubmitting}
        />
      </form>
    </div>
  );
}