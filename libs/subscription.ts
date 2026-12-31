import type { SubscriptionPlan, UserSubscription, SubscriptionTier } from '@/libs/types';

/**
 * Format price for display
 */
export function formatPrice(price: number, currency: string = 'EUR'): string {
  return new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(price);
}

export type { SubscriptionPlan, UserSubscription, SubscriptionTier };
