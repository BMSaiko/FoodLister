import type { Notification, NotificationType } from '@/types/notification';

export type FilterKey = 'all' | 'unread' | 'meals' | 'social' | 'lists' | 'system';

export const FILTER_GROUPS: { key: FilterKey; types?: NotificationType[] }[] = [
  { key: 'all' },
  { key: 'unread' },
  { key: 'meals', types: ['meal_invitation', 'meal_reminder'] },
  { key: 'social', types: ['comment_reply', 'like', 'mention', 'review_created'] },
  { key: 'lists', types: ['list_invite', 'list_update'] },
  { key: 'system', types: ['system', 'release'] },
];

export const FILTER_LABELS: Record<FilterKey, string> = {
  all: 'Todas',
  unread: 'Não lidas',
  meals: 'Refeições',
  social: 'Social',
  lists: 'Listas',
  system: 'Sistema',
};

export function matchesFilter(n: Pick<Notification, 'type' | 'read'>, key: FilterKey): boolean {
  if (key === 'all') return true;
  if (key === 'unread') return !n.read;
  const group = FILTER_GROUPS.find((g) => g.key === key);
  return !!group?.types?.includes(n.type as NotificationType);
}

export function countFor(list: Pick<Notification, 'type' | 'read'>[], key: FilterKey): number {
  return list.filter((n) => matchesFilter(n, key)).length;
}
