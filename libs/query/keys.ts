export const ANONYMOUS_VIEWER = 'anon';

export type PublicResource = 'restaurants' | 'restaurants-nearby' | 'restaurants-map' | 'cuisines' | 'hero' | 'home-stats';

export type ViewerResource =
  | 'restaurant'
  | 'lists'
  | 'list'
  | 'feed'
  | 'meals'
  | 'meal'
  | 'profile'
  | 'profile-reviews'
  | 'profile-lists'
  | 'profile-restaurants'
  | 'profile-meals'
  | 'follow'
  | 'notifications'
  | 'search'
  | 'location';

export type Resource = PublicResource | ViewerResource;

const PUBLIC = 'public';
const VIEWER = 'viewer';

const publicKey = (resource: PublicResource, ...parts: unknown[]) => [PUBLIC, resource, ...parts] as const;

export const queryKeys = {
  public: publicKey,
  viewer: (viewerId: string, resource: ViewerResource, ...parts: unknown[]) =>
    [VIEWER, viewerId, resource, ...parts] as const,
};

export function resourceOf(key: readonly unknown[]): Resource {
  return (key[0] === VIEWER ? key[2] : key[1]) as Resource;
}

export function viewerOf(key: readonly unknown[]): string | null {
  return key[0] === VIEWER ? (key[1] as string) : null;
}
