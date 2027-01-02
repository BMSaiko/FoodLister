# ADR-003: Shared client cache with TanStack Query

## Status
Accepted

## Date
2026-12-23

## Context
Every screen fetched its data again on mount. Going back showed a skeleton, shrank the page and lost the scroll position. The hand written caches (`localStorage`, `pendingRequests`) had no shared invalidation.

## Decision
- `@tanstack/react-query` is the only client cache, in memory only. One `QueryClient` per browser mount, never a module singleton, because client pages also render on the server.
- Keys come from `libs/query/keys.ts`: `queryKeys.public(resource, ...)` for responses equal for everyone, `queryKeys.viewer(viewerId, resource, ...)` for anything that depends on who is looking.
- `QueryProvider` sits inside `AuthProvider`. When the viewer changes it cancels and removes every query of other viewers and resets the public ones on screen. The first resolution of the session is not a change.
- A 401 ends the session in `AuthContext` (`expireSession`), so it clears the cache through the same path.
- A 401, 403 or 404 is not retried and drops the cached data of that query. Other failures keep the previous data.
- Every write calls `invalidateAfter(client, event)`. It also changes the `v` parameter, so the next request skips copies kept by the browser or the CDN.
- Unused data leaves memory after 30 minutes.

## Writes

- `useOptimisticAction` (`libs/query/optimistic.ts`) applies the change to the shared cache on tap (`apply`), sends the write with a 15 s timeout and, on failure, restores the previous state (`revert`), classifies the error (`classifyActionError`) and shows a retry toast (`showActionToast`). `preview`/`cancelPreview` let a pointerdown show the state before the click and revert when the gesture is cancelled.
- `DesiredStateQueue` (`libs/query/desiredState.ts`) coalesces rapid changes to the same resource: only the last desired state is sent, and callers waiting on a superseded intent resolve when it lands.
- Forms go through `useSubmitGuard` (`hooks/forms/useSubmitGuard.ts`): a synchronous in-flight guard with a stable submission id, so a double tap cannot send the same form twice.
- `useFormDraft` (`hooks/forms/useFormDraft.ts`) keeps per-viewer drafts in viewer-suffixed storage, surviving session expiry; `discard` clears them.
- `useStableClientId` (`hooks/forms/useStableClientId.ts`) gives each write a client id that survives retries; the API uses it as the insert key and returns the existing row on conflict, so a repeated write cannot duplicate.

## Alternatives
- SWR: smaller, but infinite lists and targeted invalidation need more code of our own.
- Next.js Router Cache: does not hold data fetched by client components.
- Our own cache: repeats deduplication, cancellation and garbage collection.

## Consequences
- One new runtime dependency; the bundle budget is 16 kB compressed on `/restaurants`.
- Personal data under a public key would leak between sessions. Use a viewer key when in doubt.
- Persisting responses to disk is a separate decision (PWA).
