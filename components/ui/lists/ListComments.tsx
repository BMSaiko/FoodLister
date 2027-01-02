"use client";

import React, { useState, useEffect, useRef } from "react";
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { useListPart } from '@/hooks/lists/useListPart';
import Link from "next/link";
import { TooltipFast } from "@/components/ui/Tooltip";
import MentionText from "@/components/ui/common/MentionText";
import MentionInput from "@/components/ui/common/MentionInput";
import Icon from '@/components/ui/icons/Icon';
import { formatTimeAgo } from "@/utils/formatters";
import { LIST_COMMENT_MAX } from '@/libs/text-limits';
import { useLanguage } from '@/contexts/LanguageContext';
import { useOptimisticAction } from '@/libs/query/optimistic';
import { HttpError } from '@/libs/query/fetcher';
import { useSubmitGuard } from '@/hooks/forms/useSubmitGuard';
import { useFormDraft } from '@/hooks/forms/useFormDraft';

interface Comment {
  id: string;
  list_id: string;
  user_id: string;
  comment: string;
  created_at: string;
  updated_at: string;
  profiles: { display_name: string | null; avatar_url: string | null; user_id_code: string | null } | null;
}

interface CommentsCache {
  comments?: Comment[];
}

interface ListCommentsProps {
  listId: string;
  isOwner: boolean;
  /** T67: id of a comment to scroll to and highlight (from URL ?comment=) */
  highlightCommentId?: string;
}

const NO_COMMENTS: Comment[] = [];

export default function ListComments({ listId, isOwner, highlightCommentId }: ListCommentsProps) {
  const { user } = useAuthUser();
  const { t, lang } = useLanguage();
  const { data, loading, queryKey } = useListPart<CommentsCache>(listId, 'comments');
  const comments = data?.comments ?? NO_COMMENTS;
  const [newComment, setNewComment] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const [failedComments, setFailedComments] = useState<ReadonlyArray<{ clientId: string; text: string }>>([]);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const scrolledTo = useRef<string | null>(null);
  const commentRefs = useRef<Record<string, HTMLDivElement | null>>({});


  useEffect(() => {
    if (!highlightCommentId || scrolledTo.current === highlightCommentId) return;
    const comment = commentRefs.current[highlightCommentId];
    if (!comment) return;
    scrolledTo.current = highlightCommentId;
    comment.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlightCommentId, comments]);

  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus();
    }
  }, [editingId]);

  const { mutate: createCommentMutate } = useOptimisticAction<{ clientId: string; text: string }, Comment | undefined>({
    mutationFn: async ({ clientId, text }, signal) => {
      const res = await fetch(`/api/lists/${listId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ comment: text, id: clientId }),
        signal,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new HttpError(res.status, typeof body?.error === "string" ? body.error : undefined);
      }
      setPendingIds(prev => { const next = new Set(prev); next.delete(clientId); return next; });
    },
    apply: (cacheClient, { clientId, text }) => {
      const current = cacheClient.getQueryData<CommentsCache>(queryKey);
      if (!current) return undefined;
      const now = new Date().toISOString();
      const optimistic: Comment = {
        id: clientId,
        list_id: listId,
        user_id: user?.id ?? "",
        comment: text,
        created_at: now,
        updated_at: now,
        profiles: {
          display_name: user?.user_metadata?.display_name ?? null,
          avatar_url: user?.user_metadata?.avatar_url ?? null,
          user_id_code: null,
        },
      };
      cacheClient.setQueryData<CommentsCache>(queryKey, cur => cur ? { ...cur, comments: [optimistic, ...(cur.comments ?? [])] } : cur);
      setPendingIds(prev => { const next = new Set(prev); next.add(clientId); return next; });
      return optimistic;
    },
    revert: (cacheClient, vars, optimistic) => {
      if (!optimistic) return;
      setPendingIds(prev => { const next = new Set(prev); next.delete(optimistic.id); return next; });
      cacheClient.setQueryData<CommentsCache>(queryKey, cur => cur ? {
        ...cur,
        comments: (cur.comments ?? []).filter(c => c.id !== optimistic.id),
      } : cur);
      setFailedComments(prev => prev.some(f => f.clientId === vars.clientId)
        ? prev
        : [...prev, { clientId: vars.clientId, text: vars.text }]);
    },
    event: "list",
    scope: [queryKey],
    action: "create-comment",
    resourceKey: ({ clientId }) => `comment:${clientId}`,
  });

  const guard = useSubmitGuard(async (values: { text: string }, submissionId: string) => {
    createCommentMutate({ clientId: submissionId, text: values.text });
  });

  const { restore, discard } = useFormDraft<string>(`list-comments-${listId}`, newComment);

  useEffect(() => {
    const saved = restore();
    if (saved) setNewComment(saved);
  }, [restore]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newComment.trim();
    if (!text || !user) return;
    void guard.submit({ text }, text);
    discard();
    setNewComment("");
  };

  const retryFailedComment = (failed: { clientId: string; text: string }) => {
    setFailedComments(prev => prev.filter(f => f.clientId !== failed.clientId));
    createCommentMutate({ clientId: failed.clientId, text: failed.text });
  };

  const discardFailedComment = (clientId: string) => {
    setFailedComments(prev => prev.filter(f => f.clientId !== clientId));
  };

  const { mutate: deleteCommentMutate } = useOptimisticAction<{ commentId: string }, { comment: Comment; index: number } | undefined>({
    mutationFn: async ({ commentId }, signal) => {
      const res = await fetch(`/api/lists/${listId}/comments?commentId=${commentId}`, {
        method: "DELETE",
        credentials: "include",
        signal,
      });
      if (res.ok || res.status === 404) return;
      const body = await res.json().catch(() => null);
      throw new HttpError(res.status, typeof body?.error === "string" ? body.error : undefined);
    },
    apply: (cacheClient, { commentId }) => {
      const current = cacheClient.getQueryData<CommentsCache>(queryKey);
      const list = current?.comments ?? [];
      const index = list.findIndex(c => c.id === commentId);
      if (index === -1) return undefined;
      const comment = list[index];
      cacheClient.setQueryData<CommentsCache>(queryKey, cur => cur ? {
        ...cur,
        comments: (cur.comments ?? []).filter(c => c.id !== commentId),
      } : cur);
      return { comment, index };
    },
    revert: (cacheClient, _vars, context) => {
      if (!context) return;
      const { comment, index } = context;
      cacheClient.setQueryData<CommentsCache>(queryKey, cur => {
        if (!cur || (cur.comments ?? []).some(c => c.id === comment.id)) return cur;
        const restored = [...(cur.comments ?? [])];
        restored.splice(Math.min(index, restored.length), 0, comment);
        return { ...cur, comments: restored };
      });
    },
    event: "list",
    scope: [queryKey],
    action: "delete-comment",
    resourceKey: ({ commentId }) => `comment:${commentId}`,
  });

  const handleDelete = (commentId: string) => {
    if (!confirm(t("Tens a certeza que desejas eliminar este comentário?"))) return;
    deleteCommentMutate({ commentId });
  };

  const startEdit = (comment: Comment) => {
    setEditingId(comment.id);
    setEditText(comment.comment);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText("");
  };

  const { mutate: editCommentMutate } = useOptimisticAction<{ commentId: string; text: string }, { comment: Comment; index: number } | undefined>({
    mutationFn: async ({ commentId, text }, signal) => {
      const res = await fetch(`/api/lists/${listId}/comments`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ commentId, comment: text }),
        signal,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new HttpError(res.status, typeof body?.error === "string" ? body.error : undefined);
      }
    },
    apply: (cacheClient, { commentId, text }) => {
      const current = cacheClient.getQueryData<CommentsCache>(queryKey);
      const list = current?.comments ?? [];
      const index = list.findIndex(c => c.id === commentId);
      if (index === -1) return undefined;
      const comment = list[index];
      const now = new Date().toISOString();
      cacheClient.setQueryData<CommentsCache>(queryKey, cur => cur ? {
        ...cur,
        comments: (cur.comments ?? []).map(c => c.id === commentId ? { ...c, comment: text, updated_at: now } : c),
      } : cur);
      return { comment, index };
    },
    revert: (cacheClient, _vars, context) => {
      if (!context) return;
      const { comment, index } = context;
      cacheClient.setQueryData<CommentsCache>(queryKey, cur => {
        if (!cur) return cur;
        const comments = [...(cur.comments ?? [])];
        const at = comments.findIndex(c => c.id === comment.id);
        if (at !== -1) comments[at] = comment;
        else comments.splice(Math.min(index, comments.length), 0, comment);
        return { ...cur, comments };
      });
    },
    event: "list",
    scope: [queryKey],
    action: "edit-comment",
    resourceKey: ({ commentId }) => `comment:${commentId}`,
  });

  const handleEdit = (commentId: string) => {
    if (!editText.trim()) return;
    editCommentMutate({ commentId, text: editText.trim() });
    setEditingId(null);
    setEditText("");
  };

  const wasEdited = (comment: Comment) => {
    return new Date(comment.updated_at).getTime() - new Date(comment.created_at).getTime() > 1000;
  };

  const panel = "rounded-[14px] border border-white/[0.08] bg-[#0c0c0c] p-5";
  const heading = (
    <h3 className="mb-3 text-[13px] font-medium uppercase tracking-[0.08em] text-white/50">
      {t("Comentários")}{comments.length > 0 && <span className="normal-case tracking-normal"> ({comments.length})</span>}
    </h3>
  );
  const initials = (name?: string | null) => (name || "U").slice(0, 2).toUpperCase();

  if (loading) {
    return (
      <section className={panel} id="comentarios">
        {heading}
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="animate-pulse flex gap-3">
              <div className="w-8 h-8 bg-white/[0.04] rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 bg-white/[0.04] rounded w-1/4" />
                <div className="h-3 bg-white/[0.04] rounded w-3/4" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className={panel} id="comentarios">
      {heading}

      {comments.length === 0 && failedComments.length === 0 ? (
        <p className="py-4 text-center text-sm text-white/50">
          {user ? t("Ainda não há comentários. Sê o primeiro!") : t("Inicia sessão para comentar.")}
        </p>
      ) : (
        <div>
          {failedComments.map(failed => (
            <div key={failed.clientId} className="flex gap-3 py-3 border-t border-white/[0.08] first:border-t-0 first:pt-0">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-amber-500/[0.18] text-xs text-amber-300">
                {initials(user?.user_metadata?.display_name)}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-semibold">{user?.user_metadata?.display_name || t("Utilizador")}</span>
                    <span className="flex-shrink-0 text-xs text-red-400/80">{t('não enviado')}</span>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => retryFailedComment(failed)}
                      className="min-h-[44px] rounded-[10px] px-3 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
                    >
                      {t('Tentar')}
                    </button>
                    <button
                      type="button"
                      onClick={() => discardFailedComment(failed.clientId)}
                      className="min-h-[44px] rounded-[10px] px-3 text-xs text-white/50 hover:bg-white/[0.06]"
                    >
                      {t('Descartar')}
                    </button>
                  </div>
                </div>
                <MentionText text={failed.text} className="whitespace-pre-wrap leading-relaxed" />
              </div>
            </div>
          ))}
          {comments.map((comment, i) => (
            <div
              key={comment.id}
              ref={(el) => { commentRefs.current[comment.id] = el; }}
              className={`group flex gap-3 py-3 ${i === 0 && failedComments.length === 0 ? "pt-0" : "border-t border-white/[0.08]"} ${
                highlightCommentId === comment.id ? "rounded-[10px] bg-amber-500/10 ring-1 ring-amber-500/30 px-3" : ""
              }`}
            >
              <Link href={`/users/${comment.profiles?.user_id_code || comment.user_id}`} className="flex-shrink-0">
                {comment.profiles?.avatar_url ? (
                  <img src={comment.profiles.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/[0.18] text-xs text-amber-300">
                    {initials(comment.profiles?.display_name)}
                  </div>
                )}
              </Link>

              <div className="min-w-0 flex-1 text-sm">
                {editingId === comment.id ? (
                  <div className="space-y-2">
                    <textarea
                      ref={editRef}
                      aria-label={t("Editar comentário")}
                      value={editText}
                      onChange={e => setEditText(e.target.value)}
                      className="w-full resize-none rounded-[10px] border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white/85 focus:border-amber-500/40 focus:outline-none"
                      rows={2}
                      maxLength={LIST_COMMENT_MAX}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <TooltipFast content={t("Cancelar")}>
                        <button
                          onClick={cancelEdit}
                          className="flex h-11 w-11 items-center justify-center rounded-[10px] text-white/50 hover:bg-white/[0.06]"
                          aria-label={t("Cancelar")}
                        >
                          <Icon name="fechar" className="h-4 w-4" />
                        </button>
                      </TooltipFast>
                      <TooltipFast content={t("Guardar")}>
                        <button
                          onClick={() => handleEdit(comment.id)}
                          disabled={!editText.trim()}
                          className="flex h-11 w-11 items-center justify-center rounded-[10px] text-amber-300 hover:bg-amber-500/10 disabled:opacity-30"
                          aria-label={t("Guardar")}
                        >
                          <Icon name="visto" className="h-4 w-4" />
                        </button>
                      </TooltipFast>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Link href={`/users/${comment.profiles?.user_id_code || comment.user_id}`} className="truncate font-semibold hover:text-amber-300">
                          {comment.profiles?.display_name || t("Utilizador")}
                        </Link>
                        <span className="flex-shrink-0 text-xs text-white/50">{formatTimeAgo(comment.created_at, lang)}</span>
                        {pendingIds.has(comment.id) && (
                          <span className="flex-shrink-0 text-xs text-amber-400/70">{t('a enviar...')}</span>
                        )}
                        {wasEdited(comment) && (
                          <span className="flex-shrink-0 text-xs italic text-white/30">{t("(editado)")}</span>
                        )}
                      </div>
                      <div className="flex flex-shrink-0 items-center">
                        {user?.id === comment.user_id && (
                          <TooltipFast content="Editar comentário">
                            <button
                              onClick={() => startEdit(comment)}
                              className="flex h-11 w-11 items-center justify-center rounded-[10px] text-white/40 hover:bg-amber-500/10 hover:text-amber-300"
                              aria-label={t("Editar comentário")}
                            >
                              <Icon name="editar" className="h-4 w-4" />
                            </button>
                          </TooltipFast>
                        )}
                        {(user?.id === comment.user_id || isOwner) && (
                          <TooltipFast content={t("Eliminar comentário")}>
                            <button
                              onClick={() => handleDelete(comment.id)}
                              className="flex h-11 w-11 items-center justify-center rounded-[10px] text-white/40 hover:bg-red-500/10 hover:text-red-400"
                              aria-label={t("Eliminar comentário")}
                            >
                              <Icon name="apagar" className="h-4 w-4" />
                            </button>
                          </TooltipFast>
                        )}
                      </div>
                    </div>
                    <MentionText text={comment.comment} className="whitespace-pre-wrap leading-relaxed" />
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {user && (
        <form onSubmit={handleSubmit} className="mt-2 flex gap-2">
          <MentionInput
            wrapperClassName="flex-1"
            maxLength={LIST_COMMENT_MAX}
            value={newComment}
            onChange={setNewComment}
            placeholder={t("Escrever comentário… @ para mencionar")}
            className="min-h-[44px] w-full rounded-[10px] border border-white/[0.08] bg-white/[0.03] px-3.5 text-sm text-white/85 placeholder:text-white/30 focus:border-amber-500/40 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newComment.trim()}
            className="flex min-h-[44px] items-center gap-2 rounded-[10px] bg-amber-500 px-4 text-sm font-semibold text-[#111] transition-colors hover:bg-amber-400 disabled:opacity-40"
          >
            <Icon name="enviar" className="h-4 w-4" />
            {t("Enviar")}
          </button>
        </form>
      )}
    </section>
  );
}
