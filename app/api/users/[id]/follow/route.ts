import { NextRequest, NextResponse } from 'next/server';
import { getServerClient } from '@/libs/supabase/server';
import { privateNoStore, withCachePolicy } from '@/libs/http-cache';

// GET: follower count of [id] + whether current user follows. POST: set desired follow state; without a body it toggles.
export const dynamic = 'force-dynamic';

async function GETHandler(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await getServerClient(request, new NextResponse());
  const { data: { user } } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  if (!supabase) return NextResponse.json({ error: 'Unauthorized', code: 'AUTHENTICATION_ERROR' }, { status: 401 });

  const { count } = await supabase
    .from('user_follows').select('id', { count: 'exact', head: true }).eq('following_id', id);
  let following = false;
  if (user && user.id !== id) {
    const { data } = await supabase.from('user_follows').select('id').eq('follower_id', user.id).eq('following_id', id).maybeSingle();
    following = !!data;
  }
  return NextResponse.json({ followers: count || 0, following });
}

async function POSTHandler(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await getServerClient(request, new NextResponse());
  if (!supabase) return NextResponse.json({ error: 'Authentication required', code: 'AUTHENTICATION_ERROR' }, { status: 401 });
  const { data: { user } } = await supabase.auth.getUser();
  const { id } = await params;
  if (!user) return NextResponse.json({ error: 'Authentication required', code: 'AUTHENTICATION_ERROR' }, { status: 401 });
  if (user.id === id) return NextResponse.json({ error: 'Cannot follow yourself' }, { status: 400 });

  let desired: boolean | null = null;
  try {
    const body = await request.json();
    if (typeof body?.following === 'boolean') desired = body.following;
  } catch {
    desired = null;
  }

  const { data: existing } = await supabase.from('user_follows').select('id').eq('follower_id', user.id).eq('following_id', id).maybeSingle();
  const currentlyFollowing = !!existing;
  const target = desired ?? !currentlyFollowing;

  if (target && !currentlyFollowing) {
    const { error } = await supabase.from('user_follows').insert({ follower_id: user.id, following_id: id });
    if (error && error.code !== '23505') {
      return NextResponse.json({ error: 'Could not follow user', code: 'WRITE_FAILED' }, { status: 500 });
    }
  } else if (!target && currentlyFollowing && existing) {
    const { error } = await supabase.from('user_follows').delete().eq('id', existing.id);
    if (error) {
      return NextResponse.json({ error: 'Could not unfollow user', code: 'WRITE_FAILED' }, { status: 500 });
    }
  }

  const { count } = await supabase.from('user_follows').select('id', { count: 'exact', head: true }).eq('following_id', id);
  return NextResponse.json({ followers: count || 0, following: target });
}

export const GET = withCachePolicy(privateNoStore, GETHandler);

export const POST = withCachePolicy(privateNoStore, POSTHandler);
