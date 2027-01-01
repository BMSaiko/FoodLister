'use client';

import React, { useRef } from 'react';
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { useListLike, type LikeVars } from '@/hooks/lists/useListLike';
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts';
import PendingMark from '@/components/pwa/PendingMark';

// ponytail: like-only popularity. Toggle via /api/lists/[id]/like. No downvote.
export default function LikeButton({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const { user } = useAuthUser();
  const { count, liked, toggle, previewToggle, cancelPreview } = useListLike(listId);
  const pressRef = useRef<LikeVars | null>(null);

  const handlePointerDown = () => {
    if (!user) return;
    const variables: LikeVars = { listId, liked: !liked };
    pressRef.current = variables;
    previewToggle(variables);
  };

  const handlePointerCancel = () => {
    pressRef.current = null;
    cancelPreview();
  };

  const handlePointerLeave = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') handlePointerCancel();
  };

  const handleClick = () => {
    if (!user) return;
    const variables = pressRef.current ?? { listId, liked: !liked };
    pressRef.current = null;
    toggle(variables);
  };

  return (
    <button
      onPointerDown={handlePointerDown}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      disabled={!user}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium transition-colors ${
        liked ? 'bg-red-500/15 text-red-400 ring-1 ring-red-500/30' : 'bg-white/5 text-white/60 ring-1 ring-white/10 hover:bg-white/10'
      } disabled:opacity-50`}
      title={user ? (liked ? t('Remover gosto') : t('Gosto nesta lista')) : t('Entra para dar gosto')}
    >
      <Icon name="coracao" className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
      {count || ''}
      <PendingMark type="like" ids={[listId]} />
    </button>
  );
}