import { NextRequest, NextResponse } from 'next/server';
import { getServerClient } from '@/libs/supabase/server';
import { getErrorMessage } from '@/types/api';
import { isUuid, resolveListId } from '@/libs/slug';
import type { ApiErrorType } from '@/types/api';
import { createNotification } from '@/libs/notifications/service';
import { notifyMentionedUsers } from '@/libs/mentions';
import { privateNoStore, withCachePolicy } from '@/libs/http-cache';
import { isTooLong, LIST_COMMENT_MAX } from '@/libs/text-limits';
import { textTooLongResponse } from '@/libs/text-too-long';

// GET - Fetch all comments for a list
async function GETHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { id } = await params;

    if (!id) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
    }

    const { data: comments, error } = await supabase
      .from('list_comments')
      .select(`
        *,
        profiles (
          display_name,
          avatar_url,
          user_id_code
        )
      `)
      .eq('list_id', (await resolveListId(supabase, id)) ?? id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching comments:', error);
      const errorType = 'DATABASE_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
    }

    return NextResponse.json({ comments: comments || [] });
  } catch {
    const errorType = 'INTERNAL_ERROR' as ApiErrorType;
    return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
  }
}

// POST - Create a new comment
async function POSTHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await getServerClient(request, new NextResponse());
    if (!supabase) {
      const errorType = 'AUTHENTICATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 401 });
    }
    const { id } = await params;

    if (!id) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
    }

    // Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      const errorType = 'AUTHENTICATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 401 });
    }

    const body = await request.json();
    const { comment, id: clientId } = body;

    if (!comment || comment.trim().length === 0) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
    }

    if (isTooLong(comment, LIST_COMMENT_MAX)) {
      return textTooLongResponse(LIST_COMMENT_MAX);
    }

    if (clientId !== undefined && clientId !== null) {
      if (typeof clientId !== 'string' || !isUuid(clientId)) {
        const errorType = 'VALIDATION_ERROR' as ApiErrorType;
        return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
      }
    }

    // Get user's display name
    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name, user_id_code')
      .eq('user_id', user.id)
      .single();

    const insertPayload: Record<string, unknown> = {
      list_id: (await resolveListId(supabase, id)) ?? id,
      user_id: user.id,
      comment: comment.trim(),
    };
    if (clientId) insertPayload.id = clientId;

    const { data: newComment, error: createError } = await supabase
      .from('list_comments')
      .insert(insertPayload)
      .select()
      .single();

    if (createError) {
      if (createError.code === '23505' && clientId) {
        const { data: existing } = await supabase
          .from('list_comments')
          .select(`
            *,
            profiles (
              display_name,
              avatar_url,
              user_id_code
            )
          `)
          .eq('id', clientId)
          .single();

        if (existing?.user_id === user.id) {
          return NextResponse.json({ comment: existing });
        }
        if (existing) {
          const errorType = 'VALIDATION_ERROR' as ApiErrorType;
          return NextResponse.json({ error: 'Este comentário já foi enviado.', code: errorType }, { status: 409 });
        }
      }
      console.error('Error creating comment:', createError);
      const errorType = 'DATABASE_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
    }

    // ponytail: notify the list owner that a comment was added
    const { data: commentList } = await supabase
      .from('lists')
      .select('creator_id, name')
      .eq('id', (await resolveListId(supabase, id)) ?? id)
      .single();
    if (commentList?.creator_id && commentList.creator_id !== user.id) {
      createNotification({
        userId: commentList.creator_id,
        type: 'comment_reply',
        title: 'Novo comentário',
        message: `${profile?.display_name || 'Alguém'} comentou na lista ${commentList?.name ?? 'a tua lista'}.`,
        link: `/lists/${id}?comment=${newComment.id}`,
      }).catch(() => {});
    }

    // T36: notify mentioned users in the comment
    await notifyMentionedUsers(supabase, comment, user, {
      type: 'mention',
      title: 'Menção num comentário',
      message: `Foste mencionado num comentário na lista ${commentList?.name ?? 'a tua lista'}.`,
      link: `/lists/${id}?comment=${newComment.id}`,
    });

    return NextResponse.json({ 
      comment: {
        ...newComment,
        profiles: {
          display_name: profile?.display_name || 'Utilizador',
          avatar_url: null,
          user_id_code: profile?.user_id_code || null,
        }
      }
    });
  } catch {
    const errorType = 'INTERNAL_ERROR' as ApiErrorType;
    return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
  }
}

// DELETE - Delete a comment
async function DELETEHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await getServerClient(request, new NextResponse());
    if (!supabase) {
      const errorType = 'AUTHENTICATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 401 });
    }
    const { id } = await params;

    if (!id) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
    }

    // Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      const errorType = 'AUTHENTICATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 401 });
    }

    const url = new URL(request.url);
    const commentId = url.searchParams.get('commentId');

    if (!commentId) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
    }

    // Check if user owns the comment
    const { data: comment, error: fetchError } = await supabase
      .from('list_comments')
      .select('user_id')
      .eq('id', commentId)
      .single();

    if (fetchError || !comment) {
      const errorType = 'NOT_FOUND' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 404 });
    }

    if (comment.user_id !== user.id) {
      const errorType = 'AUTHORIZATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 403 });
    }

    const { error: deleteError } = await supabase
      .from('list_comments')
      .delete()
      .eq('id', commentId);

    if (deleteError) {
      console.error('Error deleting comment:', deleteError);
      const errorType = 'DATABASE_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Comment deleted successfully' });
  } catch {
    const errorType = 'INTERNAL_ERROR' as ApiErrorType;
    return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
  }
}

// PUT - Edit a comment
async function PUTHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await getServerClient(request, new NextResponse());
    if (!supabase) {
      const errorType = 'AUTHENTICATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 401 });
    }
    const { id } = await params;

    if (!id) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
    }

    // Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      const errorType = 'AUTHENTICATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 401 });
    }

    const body = await request.json();
    const { commentId, comment: newText } = body;

    if (!commentId || !newText || newText.trim().length === 0) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
    }

    if (isTooLong(newText, LIST_COMMENT_MAX)) {
      return textTooLongResponse(LIST_COMMENT_MAX);
    }

    // Check if user owns the comment
    const { data: existing, error: fetchError } = await supabase
      .from('list_comments')
      .select('user_id')
      .eq('id', commentId)
      .single();

    if (fetchError || !existing) {
      const errorType = 'NOT_FOUND' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 404 });
    }

    if (existing.user_id !== user.id) {
      const errorType = 'AUTHORIZATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 403 });
    }

    const { data: updated, error: updateError } = await supabase
      .from('list_comments')
      .update({ comment: newText.trim(), updated_at: new Date().toISOString() })
      .eq('id', commentId)
      .select(`
        *,
        profiles (
          display_name,
          avatar_url,
          user_id_code
        )
      `)
      .single();

    if (updateError) {
      console.error('Error updating comment:', updateError);
      const errorType = 'DATABASE_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
    }

    return NextResponse.json({ comment: updated });
  } catch {
    const errorType = 'INTERNAL_ERROR' as ApiErrorType;
    return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
  }
}

export const GET = withCachePolicy(privateNoStore, GETHandler);

export const POST = withCachePolicy(privateNoStore, POSTHandler);

export const DELETE = withCachePolicy(privateNoStore, DELETEHandler);

export const PUT = withCachePolicy(privateNoStore, PUTHandler);
