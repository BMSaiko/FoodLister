// T48 — GET /api/admin/reports : fila de reports (admin).
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/libs/supabase/server';
import { privateNoStore, withCachePolicy } from '@/libs/http-cache';
import { serverError } from '@/libs/api-error';

const TYPE_TABLE: Record<string, { table: string; name_field: string }> = {
  restaurant: { table: 'restaurants', name_field: 'name' },
  review:     { table: 'reviews',     name_field: 'comment' },
  list:       { table: 'lists',       name_field: 'name' },
  profile:    { table: 'profiles',    name_field: 'display_name' },
};

async function GETHandler(request: NextRequest) {
  const auth = await requireAdmin(request, new NextResponse());
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status') || 'pending';

  const { data, error } = await auth.supabase
    .from('reports')
    .select('id, target_type, target_id, reason, details, status, created_at, reporter_id')
    .eq('status', status)
    .order('created_at', { ascending: false });

  if (error) {
    return serverError('Admin reports list error:', error);
  }

  const reporterIds = [...new Set((data || []).map(r => r.reporter_id).filter(Boolean))];
  const profilesMap = new Map<string, string>();

  if (reporterIds.length > 0) {
    const { data: profiles } = await auth.supabase
      .from('profiles')
      .select('user_id, display_name')
      .in('user_id', reporterIds);

    for (const p of profiles || []) {
      if (p.display_name) profilesMap.set(p.user_id, p.display_name);
    }
  }

  const items = [];
  for (const r of data || []) {
    const meta = TYPE_TABLE[r.target_type];
    let target = null;
    if (meta) {
      const { data: row } = await auth.supabase
        .from(meta.table)
        .select(meta.name_field)
        .eq('id', r.target_id)
        .maybeSingle();
      target = row ? (row as any)[meta.name_field] : '';
    }
    const { reporter_id, ...reportData } = r;
    items.push({
      ...reportData,
      target,
      profiles: { display_name: profilesMap.get(reporter_id) || null }
    });
  }

  return NextResponse.json({ data: items });
}

export const GET = withCachePolicy(privateNoStore, GETHandler);
