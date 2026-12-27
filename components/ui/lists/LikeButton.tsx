'use client';

import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { useListPart } from '@/hooks/lists/useListPart';
import Icon from '@/components/ui/icons/Icon';

interface Like {
  count: number;
  liked: boolean;
}

// ponytail: like-only popularity. Toggle via /api/lists/[id]/like. No downvote.
export default function LikeButton({ listId }: { listId: string }) {
  const { user } = useAuthUser();
  const { data, update } = useListPart<Like>(listId, 'like');
  const count = data?.count ?? 0;
  const liked = data?.liked ?? false;

  const toggle = async () => {
    if (!user) return;
    const res = await fetch(`/api/lists/${listId}/like`, { method: 'POST', credentials: 'include' });
    if (res.ok) { const next: Like = await res.json(); await update(() => next); }
  };

  return (
    <button
      onClick={toggle}
      disabled={!user}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium transition-colors ${
        liked ? 'bg-red-500/15 text-red-400 ring-1 ring-red-500/30' : 'bg-white/5 text-white/60 ring-1 ring-white/10 hover:bg-white/10'
      } disabled:opacity-50`}
      title={user ? (liked ? 'Remover gosto' : 'Gosto nesta lista') : 'Entra para dar gosto'}
    >
      <Icon name="coracao" className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
      {count || ''}
    </button>
  );
}
