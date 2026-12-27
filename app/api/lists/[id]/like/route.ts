import { NextRequest, NextResponse } from 'next/server';
import { getServerClient } from '@/libs/supabase/server';
import { resolveListId } from '@/libs/slug';
import { createNotification } from '@/libs/notifications/service';
import { privateNoStore, withCachePolicy } from '@/libs/http-cache';

// GET: like count + whether current user liked. POST: set desired like state; without a body it toggles.
export const dynamic = 'force-dynamic';

async function GETHandler(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await getServerClient(request, new NextResponse());
  const listId = (await resolveListId(supabase, id)) ?? id;
  const { data: { user } } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  if (!supabase) return NextResponse.json({ error: 'Unauthorized', code: 'AUTHENTICATION_ERROR' }, { status: 401 });
  const { count } = await supabase
    .from('list_likes').select('id', { count: 'exact', head: true }).eq('list_id', listId);
  let liked = false;
  if (user) {
    const { data } = await supabase.from('list_likes').select('id').eq('list_id', listId).eq('user_id', user.id).maybeSingle();
    liked = !!data;
  }
  return NextResponse.json({ count: count || 0, liked });
}

async function POSTHandler(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await getServerClient(request, new NextResponse());
  if (!supabase) return NextResponse.json({ error: 'Authentication required', code: 'AUTHENTICATION_ERROR' }, { status: 401 });
  const { data: { user } } = await supabase.auth.getUser();
  const { id } = await params;
  const listId = (await resolveListId(supabase, id)) ?? id;
  if (!user) return NextResponse.json({ error: 'Authentication required', code: 'AUTHENTICATION_ERROR' }, { status: 401 });

  let desired: boolean | null = null;
  try {
    const body = await request.json();
    if (typeof body?.liked === 'boolean') desired = body.liked;
  } catch {
    desired = null;
  }

  const { data: existing } = await supabase.from('list_likes').select('id').eq('list_id', listId).eq('user_id', user.id).maybeSingle();
  const currentlyLiked = !!existing;
  const target = desired ?? !currentlyLiked;

  let inserted = false;
  if (target && !currentlyLiked) {
    const { error } = await supabase.from('list_likes').insert({ list_id: listId, user_id: user.id });
    if (error && error.code !== '23505') {
      return NextResponse.json({ error: 'Could not like this list', code: 'WRITE_FAILED' }, { status: 500 });
    }
    inserted = !error;
  } else if (!target && currentlyLiked && existing) {
    const { error } = await supabase.from('list_likes').delete().eq('id', existing.id);
    if (error) {
      return NextResponse.json({ error: 'Could not unlike this list', code: 'WRITE_FAILED' }, { status: 500 });
    }
  }

  const { count } = await supabase.from('list_likes').select('id', { count: 'exact', head: true }).eq('list_id', listId);

  if (inserted) {
    const { data: likerProfile } = await supabase
      .from('profiles').select('display_name').eq('user_id', user.id).maybeSingle();
    const likerName = likerProfile?.display_name ?? user.email?.split('@')[0] ?? 'Alguém';
    const { data: listMeta } = await supabase
      .from('lists').select('creator_id, name').eq('id', listId).maybeSingle();
    if (listMeta?.creator_id && listMeta.creator_id !== user.id) {
      createNotification({
        userId: listMeta.creator_id,
        type: 'like',
        title: `Novo gosto em "${listMeta.name}"`,
        message: `${likerName} gostou da tua lista "${listMeta.name}".`,
        link: `/lists/${listId}`,
      }).catch(() => {});
    }
  }

  return NextResponse.json({ count: count || 0, liked: target });
}

export const GET = withCachePolicy(privateNoStore, GETHandler);

export const POST = withCachePolicy(privateNoStore, POSTHandler);
