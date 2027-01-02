import { QueryCache, QueryClient } from '@tanstack/react-query';
import { isAccessLost } from './fetcher';

const MINUTE_MS = 60 * 1000;
const MAX_RETRIES = 1;

export const STALE_TIME = {
  reference: 30 * MINUTE_MS,
  public: 2 * MINUTE_MS,
  personal: MINUTE_MS,
} as const;

export const GC_TIME = 30 * MINUTE_MS;

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (isAccessLost(error) && query.state.data !== undefined) {
          query.setState({ data: undefined, dataUpdatedAt: 0 });
        }
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME.personal,
        gcTime: typeof window === 'undefined' ? Infinity : GC_TIME,
        networkMode: 'online',
        refetchOnReconnect: false,
        refetchOnWindowFocus: true,
        retry: (failures, error) => !isAccessLost(error) && failures < MAX_RETRIES,
      },
    },
  });
}
