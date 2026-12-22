import { NextRequest, NextResponse } from 'next/server';
import { getServerClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { privateNoStore, withCachePolicy } from '@/libs/http-cache';
import { serverError } from '@/libs/api-error';

async function DELETEHandler(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await getServerClient(request, new NextResponse()) as any;
    if (!supabase) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { data: profile, error: pe } = await supabase.from('profiles').select('is_admin').eq('user_id', user.id).single();
    if (pe) console.error('Admin DELETE review - profile error:', pe.message || pe);
    if (!profile?.is_admin) return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    const admin = createAdminClient();
    if (!admin) return serverError('SUPABASE_SERVICE_ROLE_KEY is not configured');
    const { error } = await admin.from('reviews').delete().eq('id', id);
    if (error) { return serverError('Admin DELETE review - delete error:', error); }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return serverError('Admin DELETE review - catch:', error);
  }
}

export const DELETE = withCachePolicy(privateNoStore, DELETEHandler);
