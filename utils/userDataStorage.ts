export const USER_DATA_PREFIXES = {
  PROFILE: 'user_profile_',
  REVIEWS: 'user_reviews_',
  LISTS: 'user_lists_',
  RESTAURANTS: 'user_restaurants_',
  DRAFTS: 'user_drafts_',
} as const;

let generation = 0;

export const sessionGeneration = () => generation;

export const viewerSuffix = (viewerId: string | null | undefined) => `@${viewerId ?? 'anon'}`;

const expiryListeners = new Set<() => void>();

export function onSessionExpired(listener: () => void) {
  expiryListeners.add(listener);
  return () => {
    expiryListeners.delete(listener);
  };
}

const clearListeners = new Set<() => void>();

export function onUserDataCleared(listener: () => void) {
  clearListeners.add(listener);
  return () => {
    clearListeners.delete(listener);
  };
}

function removeUserData(keep?: string, keepPrefix?: string) {
  try {
    const prefixes = Object.values(USER_DATA_PREFIXES);
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        prefixes.some(prefix => key.startsWith(prefix)) &&
        !(keepPrefix && key.startsWith(keepPrefix)) &&
        !(keep && key.endsWith(keep))
      ) {
        keys.push(key);
      }
    }
    keys.forEach(key => localStorage.removeItem(key));
  } catch (error) {
    console.warn('Error clearing user data:', error);
  }
}

export function clearUserData() {
  generation += 1;
  removeUserData();
  clearListeners.forEach(listener => listener());
}

export function expireSession() {
  generation += 1;
  removeUserData(undefined, USER_DATA_PREFIXES.DRAFTS);
  clearListeners.forEach(listener => listener());
  expiryListeners.forEach(listener => listener());
}

export function purgeForeignUserData(viewerId: string | null | undefined) {
  removeUserData(viewerSuffix(viewerId));
}
