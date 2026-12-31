import { buildId, isPwaDisabled } from '@/libs/pwa/config';
import { disabledWorkerSource, workerSource } from '@/libs/pwa/worker-source';

export const dynamic = 'force-dynamic';

export function GET() {
  const source = isPwaDisabled() ? disabledWorkerSource() : workerSource(buildId());
  return new Response(source, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}
