import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';
import { getClient } from '@/libs/supabase/client';
import { parseSearchTerms, applySearchFilter } from '@/libs/search';

export interface SearchResult {
  id: string;
  slug?: string | null;
  type: 'restaurant' | 'list' | 'user';
  title: string;
  subtitle?: string;
  userIdCode?: string;
}

const DEBOUNCE_MS = 300;
const NO_RESULTS: SearchResult[] = [];

async function search(term: string, signal: AbortSignal): Promise<SearchResult[]> {
  const supabase = getClient();
  const terms = parseSearchTerms(term);
  const pattern = `%${term}%`;
  const selectRestaurants = () => supabase.from('restaurants').select('id, slug, name, location');
  const [nameHits, allHits, lists, users] = await Promise.all([
    applySearchFilter(selectRestaurants().limit(5), terms, ['name']).abortSignal(signal),
    applySearchFilter(selectRestaurants().limit(5), terms).abortSignal(signal),
    supabase.from('lists').select('id, slug, name, description').ilike('name', pattern).eq('is_public', true).limit(5).abortSignal(signal),
    supabase.from('profiles').select('id, display_name, user_id_code').or(`display_name.ilike.${pattern},user_id_code.ilike.${pattern}`).limit(3).abortSignal(signal),
  ]);
  if (nameHits.error && allHits.error && lists.error && users.error) throw new Error(nameHits.error.message);
  const seen = new Set<string>();
  const restaurantRows: any[] = [];
  for (const res of [nameHits, allHits]) {
    for (const row of (res.data ?? []) as any[]) {
      if (!seen.has(row.id)) { seen.add(row.id); restaurantRows.push(row); }
    }
  }
  return [
    ...restaurantRows.slice(0, 5).map((row): SearchResult => ({
      id: row.id, slug: row.slug || null, type: 'restaurant', title: row.name, subtitle: row.location || undefined,
    })),
    ...((lists.data ?? []) as any[]).map((row): SearchResult => ({
      id: row.id, slug: row.slug || null, type: 'list', title: row.name, subtitle: row.description || undefined,
    })),
    ...((users.data ?? []) as any[]).map((row): SearchResult => ({
      id: row.id,
      type: 'user',
      title: row.display_name,
      subtitle: row.user_id_code ? `#${row.user_id_code}` : undefined,
      userIdCode: row.user_id_code || undefined,
    })),
  ];
}

export function useGlobalSearch(query: string) {
  const viewerId = useViewerId();
  const term = query.trim();
  const [searched, setSearched] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSearched(term), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [term]);

  const { data, isFetching, isPlaceholderData } = useQuery({
    queryKey: queryKeys.viewer(viewerId ?? ANONYMOUS_VIEWER, 'search', searched),
    enabled: searched !== '' && viewerId !== undefined,
    queryFn: ({ signal }) => search(searched, signal),
    placeholderData: previous => previous,
  });

  const waiting = term !== searched || viewerId === undefined || (isFetching && (!data || isPlaceholderData));
  return { results: (term && data) || NO_RESULTS, loading: term !== '' && waiting };
}
