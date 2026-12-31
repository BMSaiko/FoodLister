export type NotificationType =
  | 'meal_invitation'
  | 'meal_reminder'
  | 'review_created'
  | 'comment_reply'
  | 'list_invite'
  | 'list_update'
  | 'like'
  | 'mention'
  | 'system'
  | 'release';

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType | string;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationFilter {
  unreadOnly?: boolean;
  types?: NotificationType[];
  limit?: number;
  offset?: number;
}

export interface NotificationActionResult {
  success: boolean;
  error?: string;
}

export const NOTIFICATION_TYPE_CONFIG: Record<NotificationType, { color: string }> = {
  meal_invitation: { color: '#f59e0b' },
  meal_reminder: { color: '#f97316' },
  review_created: { color: '#eab308' },
  comment_reply: { color: '#3b82f6' },
  list_invite: { color: '#22c55e' },
  list_update: { color: '#14b8a6' },
  like: { color: '#ec4899' },
  mention: { color: '#a855f7' },
  system: { color: 'rgba(255,255,255,0.5)' },
  release: { color: '#f59e0b' },
};
