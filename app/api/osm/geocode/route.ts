import { NextRequest, NextResponse } from 'next/server';
import { OSMService } from '@/utils/googleMapsExtractor';
import { privateNoStore, withCachePolicy } from '@/libs/http-cache';
import { checkRateLimit } from '@/libs/rate-limit';

/**
 * Server-side proxy para o Nominatim (reverse + forward geocode).
 * O browser nao pode impor o header 'User-Agent' (forbidden header), e o
 * Nominatim/Cloudflare bloqueia sessions sem UA proprio -> "Failed to fetch"
 * client-side. Correr o fetch aqui (Node) deixa impor o UA FoodLister.
 * Mesmo padrao do resolve-google-maps-url.
 */
async function GETHandler(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const lat = sp.get('lat');
  const lon = sp.get('lon');
  const q = sp.get('q');

  const ip = request.headers.get('x-forwarded-for') || 'unknown';
  if (!checkRateLimit(`osm-geocode-${ip}`, 60, 60_000).allowed) {
    return NextResponse.json({ error: 'Too many requests', code: 'RATE_LIMITED' }, { status: 429 });
  }

  try {
    // Reverse geocode: lat+lon -> address
    if (lat !== null && lon !== null) {
      const address = await OSMService.reverseGeocode(
        parseFloat(lat),
        parseFloat(lon)
      );
      return NextResponse.json({ address });
    }

    // Forward geocode: query -> { latitude, longitude, display_name }
    if (q) {
      const result = await OSMService.forwardGeocode(q);
      return NextResponse.json({ result });
    }

    return NextResponse.json(
      { error: 'Params necessarios: lat+lon OU q' },
      { status: 400 }
    );
  } catch (error) {
    console.error('OSM geocode error:', error);
    return NextResponse.json({ error: 'Failed to geocode' }, { status: 500 });
  }
}

export const GET = withCachePolicy(privateNoStore, GETHandler);
