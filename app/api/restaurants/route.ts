// app/api/restaurants/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerClient, getPublicServerClient, requireUser } from '@/libs/supabase/server';
import { getErrorMessage } from '@/types/api';
import type { ApiErrorType } from '@/types/api';
import { cacheOrSet, cacheInvalidatePrefix } from '@/libs/cache';
import type { RestaurantSortBy, SortDirection } from '@/libs/search';
import { parseSearchTerms, escapePostgrestPattern, buildAccentInsensitivePatterns } from '@/libs/search';
import { parsePaginationFromRequest, isRandomSort } from '@/libs/utils/pagination';
import { attachCreatorCodes } from '@/libs/creatorCodes';
import { isUuid } from '@/libs/slug';
import { isValidCoordinates } from '@/libs/search';
import { privateNoStore, withCachePolicy } from '@/libs/http-cache';


interface Restaurant {
  id: string;
  name: string;
  description?: string;
  price_per_person?: number;
  rating?: number;
  location?: string;
  source_url?: string;
  creator?: string;
  menu_url?: string;
  menu_links?: string[];
  menu_images?: string[];
  phone_numbers?: string[];
  created_at: string;
  updated_at: string;
  creator_id?: string;
  creator_name?: string;
  cuisine_types?: Array<{ id: string; name: string; icon?: string }>;
  features?: Array<{ id: string; name: string; icon?: string }>;
  dietary_options?: Array<{ id: string; name: string }>;
  review_count?: number;
  latitude?: number;
  longitude?: number;
  opening_hours?: string | null;
}

function isCurrentlyOpen(openingHours: string | null): boolean | null {
  if (!openingHours) return null;
  try {
    const hours = JSON.parse(openingHours);
    const now = new Date();
    const dayNames = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
    const today = dayNames[now.getDay()];
    const currentTime = now.getHours() * 60 + now.getMinutes();
    const todayHours = hours[today];
    if (!todayHours || todayHours.length === 0) return false;
    for (const slot of todayHours) {
      const [openH, openM] = slot.open.split(':').map(Number);
      const [closeH, closeM] = slot.close.split(':').map(Number);
      if (currentTime >= openH * 60 + openM && currentTime <= closeH * 60 + closeM) return true;
    }
    return false;
  } catch { return null; }
}

async function GETHandler(request: NextRequest) {
  const response = NextResponse.next();
  try {
    const supabase = await getServerClient(request, response);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const openNowParam = searchParams.get('open_now');
    const priceMin = searchParams.get('price_min');
    const priceMax = searchParams.get('price_max');
    const ratingMin = searchParams.get('rating_min');
    const locationParam = searchParams.get('location');
    const cuisineList = (searchParams.get('cuisines') || '').split(',').map((c) => c.trim()).filter(Boolean);
    const cuisinesAreIds = cuisineList.length > 0 && cuisineList.every((c) => isUuid(c));
    // junção !inner só para filtrar (alias próprio: não altera o array cuisine_types devolvido)
    const cuisineFilterEmbed = cuisineList.length
      ? ', cuisine_filter:restaurant_cuisine_types!inner(cuisine_type:cuisine_types!inner(id, name))'
      : '';
    const sortByParam = (searchParams.get('sort_by') || 'name') as RestaurantSortBy;
    const sortDirectionParam = (searchParams.get('sort_direction') || 'asc') as SortDirection;
    const randomParam = isRandomSort(request);
    const { page, limit, from, to, all: isAll } = parsePaginationFromRequest(request, { defaultLimit: 25 });
    let client = supabase;
    const isPublicRequest = !supabase;
    if (!supabase) {
      const publicClient = await getPublicServerClient();
      if (!publicClient) {
        const errorType = 'INTERNAL_ERROR' as ApiErrorType;
        return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
      }
      client = publicClient;
    }
    if (!client) {
      const errorType = 'INTERNAL_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
    }
    // Skip expensive reviews(count) for large datasets (limit=all)
    const joinReviews = !isAll;
    const isPopularity = sortByParam === 'popularity';
    const baseColumns = joinReviews
      ? 'id, slug, name, description, price_per_person, rating, location, ' +
        'source_url, creator, menu_url, menu_links, menu_images, phone_numbers, ' +
        'created_at, creator_id, creator_name, latitude, ' +
        'longitude, images, display_image_index, ' +
        'cuisine_types:restaurant_cuisine_types(cuisine_type:cuisine_types(id, name, icon)), ' +
        'features:restaurant_restaurant_features(feature:restaurant_features(id, name, icon)), ' +
        'dietary_options:restaurant_dietary_options_junction(dietary_option:restaurant_dietary_options(id, name, icon)), ' +
        'reviews:reviews(count)'
      : 'id, slug, name, description, price_per_person, rating, location, ' +
        'source_url, creator, menu_url, menu_links, menu_images, phone_numbers, ' +
        'created_at, creator_id, creator_name, latitude, ' +
        'longitude, images, display_image_index, ' +
        'cuisine_types:restaurant_cuisine_types(cuisine_type:cuisine_types(id, name, icon)), ' +
        'features:restaurant_restaurant_features(feature:restaurant_features(id, name, icon)), ' +
        'dietary_options:restaurant_dietary_options_junction(dietary_option:restaurant_dietary_options(id, name, icon))';
    // Main query — always range-paginated (works with ?page=N&limit=all)
        // Build filter conditions (shared between single & multi-page fetches)
    const applyFilters = (q: any) => {
      if (search && search.trim()) {
        const terms = parseSearchTerms(search);
        if (terms.length > 0) {
          const orConditions: string[] = [];
          for (const term of terms) {
            const patterns = buildAccentInsensitivePatterns(term);
            for (const pattern of patterns) {
              orConditions.push(`name.ilike.${pattern}`);
              orConditions.push(`location.ilike.${pattern}`);
            }
          }
          q = q.or(orConditions.join(','));
        }
      }
      if (priceMin !== null) { const v = parseFloat(priceMin); if (!isNaN(v)) q = q.gte('price_per_person', v); }
      if (priceMax !== null) { const v = parseFloat(priceMax); if (!isNaN(v)) q = q.lte('price_per_person', v); }
      if (ratingMin !== null) { const v = parseFloat(ratingMin); if (!isNaN(v)) q = q.gte('rating', v); }
      if (locationParam && locationParam.trim()) q = q.ilike('location', '%' + locationParam.trim() + '%');
      if (cuisineList.length) q = q.in(cuisinesAreIds ? 'cuisine_filter.cuisine_type.id' : 'cuisine_filter.cuisine_type.name', cuisineList);
      return q;
    };

    // Sort: random if requested, otherwise by chosen column
    // ponytail: same composite formula as admin dashboard (rating 60 / review-vol 30 / price 10)
    const scoreRestaurant = (r: any) => {
      const rating = Math.min(Math.max(r.rating || 0, 0), 5);
      const reviewScore = Math.min(Math.log10((r.review_count || 0) + 1) / Math.log10(51), 1) * 5;
      const pr = r.price_per_person || 0;
      const priceScore = pr >= 60 ? 0 : Math.max(0, Math.min((60 - pr) / 60 * 5, 5));
      return Math.round((0.6 * rating + 0.3 * reviewScore + 0.1 * priceScore) * 10) / 10;
    };
    const numericCols: Record<string, string> = { rating: 'rating', price: 'price_per_person' };
    const applySort = (q: any, arr?: any[]) => {
      if (sortByParam === 'popularity' && arr) {
        arr.sort((a, b) => scoreRestaurant(b) - scoreRestaurant(a));
        return q;
      }
      if (randomParam) return q.order('name', { ascending: true }); // ponytail: cosmetic flip superseded by client shuffleArray (T76)
      const sortColMap: Record<string, string> = { rating: 'rating', price: 'price_per_person', name: 'name' };
      const col = sortColMap[sortByParam] || 'name';
      const asc = sortDirectionParam !== 'desc';
      // nulls last for numeric desc sorts (restaurants without reviews/price)
      let sorted = q.order(col, { ascending: asc, nullsFirst: !(numericCols[sortByParam] && !asc) });
      // ponytail: rating desc tiebreak by review_count (more reviews = higher for equal stars)
      if (sortByParam === 'rating' && !asc) sorted = sorted.order('review_count', { ascending: false });
      return sorted;
    };

    // Fetch + map + filter — cached by full query params (300s TTL)
    const cacheKey = `restaurants:${search||''}:${openNowParam||''}:${priceMin||''}:${priceMax||''}:${ratingMin||''}:${locationParam||''}:${cuisineList.join('|')}:${sortByParam}:${sortDirectionParam}:${randomParam?'r':''}:${isAll?'all':page}:${limit}:${isPublicRequest?'pub':'auth'}`;
    const { restaurants, pagination, meta } = await cacheOrSet(cacheKey, async () => {
      // Fetch all rows using offset loop (handles >1000 rows from Supabase REST)
      let allRestaurants: any[] = [];
      let offset = (isAll || isPopularity) ? 0 : (page - 1) * limit;
      const BATCH_SIZE = 1000;
      // ponytail: feed mode honors ?limit (real pagination); only all/popularity need the whole set
      const batchSize = (isAll || isPopularity) ? BATCH_SIZE : limit;
      let hasMore = true;
      
      while (hasMore) {
        let batchQuery = client.from('restaurants').select(baseColumns + cuisineFilterEmbed + ', updated_at, opening_hours').range(offset, offset + batchSize - 1);
        batchQuery = applyFilters(batchQuery);
        if (!isAll && !isPopularity) batchQuery = applySort(batchQuery);
        const { data: batchData, error: batchError } = await batchQuery;
        
        if (batchError) {
          if (batchError.code === '42703') {
            let fbQuery = client.from('restaurants').select(baseColumns + cuisineFilterEmbed).range(offset, offset + batchSize - 1);
            fbQuery = applyFilters(fbQuery);
            const { data: fbData, error: fbError } = await fbQuery;
            if (fbError) { throw fbError; }
            allRestaurants = allRestaurants.concat(fbData || []);
          } else {
            throw batchError;
          }
        } else {
          allRestaurants = allRestaurants.concat(batchData || []);
        }
        
        if (!isAll && !isPopularity) {
          hasMore = false;
        } else if ((batchData || []).length < batchSize) {
          hasMore = false;
        } else {
          offset += BATCH_SIZE;
        }
      }

      const fetchedRows = allRestaurants.length; // antes do filtro open_now
      const restaurantsData = allRestaurants;
      const restaurantsError: any = null;

      if (restaurantsError) {
        console.error('Error fetching restaurants:', restaurantsError);
        throw new Error('DATABASE_ERROR');
      }
      let restaurants: Restaurant[] = (restaurantsData || []).map((r: any) => ({
        id: r.id, name: r.name, description: r.description,
        price_per_person: r.price_per_person, rating: r.rating, location: r.location,
        source_url: r.source_url, creator: r.creator, menu_url: r.menu_url,
        menu_links: r.menu_links || [], menu_images: r.menu_images || [],
        phone_numbers: r.phone_numbers || [],
        created_at: r.created_at, updated_at: r.updated_at || r.created_at,
        creator_id: r.creator_id, creator_name: r.creator_name,
        cuisine_types: r.cuisine_types?.map((x: any) => x.cuisine_type).filter(Boolean) || [],
        features: r.features?.map((x: any) => x.feature).filter(Boolean) || [],
        dietary_options: r.dietary_options?.map((x: any) => x.dietary_option).filter(Boolean) || [],
        review_count: joinReviews ? (r.reviews?.[0]?.count || 0) : undefined,
        latitude: r.latitude, longitude: r.longitude, opening_hours: r.opening_hours || null,
        images: r.images || [], display_image_index: r.display_image_index ?? -1,
      }));
      await attachCreatorCodes(client, restaurants);
      if (isPublicRequest) {
        restaurants = restaurants.map(({ source_url, creator_id, creator_name, phone_numbers, ...rest }) => rest as Restaurant);
      }
      if (openNowParam === 'true') {
        restaurants = restaurants.filter((r) => r.opening_hours && isCurrentlyOpen(r.opening_hours) === true);
      } else if (openNowParam === 'false') {
        restaurants = restaurants.filter((r) => r.opening_hours && isCurrentlyOpen(r.opening_hours) === false);
      }
      // ponytail: popularity = composite formula (same as admin), sort in JS over full set
      if (isPopularity) restaurants.sort((a, b) => scoreRestaurant(b) - scoreRestaurant(a));
      // ponytail: real total for feed (api counts rows); all/popularity already hold the full set
      let realTotal = restaurants.length;
      if (!isAll && !isPopularity) {
        const startOffset = (page - 1) * limit;
        if (fetchedRows < limit && (fetchedRows > 0 || page === 1)) {
          // página incompleta: o total exato é conhecido sem 2.ª consulta
          realTotal = startOffset + fetchedRows;
        } else {
        const cq = client.from('restaurants').select('id' + cuisineFilterEmbed, { count: 'exact', head: true });
        const { count } = await applyFilters(cq);
        if (typeof count === 'number') realTotal = count;
        }
      }
      // popularity ordena o conjunto completo no servidor mas devolve só a página pedida
      if (isPopularity && !isAll) restaurants = restaurants.slice((page - 1) * limit, page * limit);
      const pagination = {
        page,
        limit,
        total: realTotal,
        totalPages: Math.ceil(restaurants.length / limit),
        hasNext: !(isAll || isPopularity) && restaurants.length === limit,
        hasPrev: page > 1,
      };
      const meta = {
        filters: {
          search: search || null, open_now: openNowParam,
          price_min: priceMin ? parseFloat(priceMin) : null,
          price_max: priceMax ? parseFloat(priceMax) : null,
          rating_min: ratingMin ? parseFloat(ratingMin) : null,
          location: locationParam || null,
          cuisines: cuisineList,
          sort_by: sortByParam, sort_direction: sortDirectionParam,
        }
      };
      return { restaurants, pagination, meta };
    }, 300);

    return NextResponse.json({
      restaurants,
      pagination: {
        page,
        limit,
        total: pagination.total,
        totalPages: Math.ceil(pagination.total / limit),
        hasNext: !isAll && restaurants.length === limit,
        hasPrev: page > 1,
      },
      meta: {
        filters: {
          search: search || null, open_now: openNowParam,
          price_min: priceMin ? parseFloat(priceMin) : null,
          price_max: priceMax ? parseFloat(priceMax) : null,
          rating_min: ratingMin ? parseFloat(ratingMin) : null,
          location: locationParam || null,
          cuisines: cuisineList,
          sort_by: sortByParam, sort_direction: sortDirectionParam,
        }
      }
    },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch (error) {
    console.error('Unexpected error in restaurants API:', error);
    const errorType = 'INTERNAL_ERROR' as ApiErrorType;
    return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
  }
}

async function POSTHandler(request: NextRequest) {
  const response = NextResponse.next();
  try {
    const auth = await requireUser(request, response);
    if (!auth.ok) return auth.response;
    const supabase = auth.supabase;
    const user = auth.user;
    const body = await request.json();
    const { name, description, images, display_image_index, location,
      source_url, menu_links, menu_images, phone_numbers, latitude, longitude, opening_hours } = body;
    if (!name || name.trim().length === 0) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
    }
    let validatedLatitude = null;
    let validatedLongitude = null;
    if (latitude !== undefined && longitude !== undefined) {
      if (!isValidCoordinates(latitude, longitude)) {
        const errorType = 'VALIDATION_ERROR' as ApiErrorType;
        return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
      }
      validatedLatitude = latitude;
      validatedLongitude = longitude;
    } else if (latitude !== undefined || longitude !== undefined) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 400 });
    }
    const { data: profileData, error: profileError } = await supabase
      .from('profiles').select('display_name').eq('user_id', user.id).single();
    const displayName = (!profileError && profileData?.display_name) ? profileData.display_name : user.email;
    const { data: restaurantData, error: restaurantError } = await supabase
      .from('restaurants').insert({
        name: name.trim(), description: description || null,
        images: images || [], display_image_index: display_image_index || -1,
        location: location || null, source_url: source_url || null,
        menu_links: menu_links || [], menu_images: menu_images || [],
        phone_numbers: phone_numbers || [], latitude: validatedLatitude,
        longitude: validatedLongitude, opening_hours: opening_hours || null,
        creator_id: user.id, creator_name: displayName,
      }).select().single();
    if (restaurantError) {
      console.error('Error creating restaurant:', restaurantError);
      const errorType = 'DATABASE_ERROR' as ApiErrorType;
      return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
    }
    cacheInvalidatePrefix('restaurants:');
    return NextResponse.json({ restaurant: restaurantData }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error in restaurant creation:', error);
    const errorType = 'INTERNAL_ERROR' as ApiErrorType;
    return NextResponse.json({ error: getErrorMessage(errorType), code: errorType }, { status: 500 });
  }
}

export const GET = withCachePolicy(privateNoStore, GETHandler);

export const POST = withCachePolicy(privateNoStore, POSTHandler);
