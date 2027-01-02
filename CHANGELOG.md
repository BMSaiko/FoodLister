# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] - 2027-01-02

### Added

- navigation bar that stays mounted between pages, with the tapped tab marked before the route changes
- installable app, with an «Instalar app» button in settings and the user menu, and instructions on iOS
- offline page in Portuguese and English that returns to the requested address when the network is back
- notice for lost, slow and restored connection; tapping a page that is not available offline keeps the current screen
- likes, follows, list items, meal answers and notification changes made offline are sent on recovery
- a new version waits for the person to tap «Atualizar»; `PWA_DISABLED=1` turns the service worker off
- own service worker that stores no personal data and removes the old `next-pwa` caches
- `npm run perf:nav` to measure tap feedback and INP on a throttled phone profile
- going back or forward to a visited screen shows it at once with the same data, filters and scroll, and refreshes it in the background
- filters and sorting of restaurants, lists, list detail, meals and map kept in the URL, so they survive a reload and can be shared
- likes, follows, notifications, list items, meal RSVP, reviews and restaurants respond on tap: the shared cache changes at once and the write goes out in the background
- a failed write reverts the screen and shows a toast with retry, and rapid taps on the same item coalesce into a single write
- submit guard on forms with a stable submission id, so a double tap cannot send the same form twice
- per-viewer form drafts kept across session expiry, with restore and discard
- safe repetition of writes with a client id: creating a list, scheduling a meal, commenting or creating a restaurant no longer duplicates on retry
- failed comments in a list show retry and discard instead of disappearing
- every screen has a loading skeleton shaped like its content, announced once to screen readers
- failed loads show an error with retry, apart from "not found" and from empty results
- the content of a new page fades in while the navigation bar stays still
- with reduced motion requested, nothing moves or loops

### Fixed

- the lists header no longer pushes the grid down while the session loads
- internal navigation no longer reloads the document, and lint rejects new page reloads
- header no longer overflows phones from 360 px wide when signed in
- list detail no longer renders in a loop that blocked opening a restaurant from it
- every screen shows the new state after creating, editing or deleting a restaurant, list, meal or review
- a slow, older search response no longer replaces the current results
- an expired session clears the personal data kept in memory
- back buttons return to the previous screen of the app, or to the parent screen when the page was opened by link
- removing a meal leads to the meals page instead of a broken profile tab
- the submit button keeps a stable width while saving, so the layout no longer jumps
- settings tells apart profile load errors from save errors
- an optimistic preview re-renders synchronously on pointerdown, so fast taps no longer wait for a frame

## [0.5.0] - 2026-12-22

### Fixed

- clear cached user data on sign out and identity change, keeping preferences

## [0.4.2] - 2026-12-22

### Fixed

- lock server-only profile columns and anon default grants

## [0.4.1] - 2026-12-21

### Fixed

- security hardening for database grants and unauthenticated routes (#418)
- protected-guard falha so em modificacao/remocao; criacao de ficheiro protegido novo passa

## [0.4.0] - 2026-11-28

### Added

- workflow que abre PR de bump de versão e CHANGELOG para dev

### Fixed

- bump gera o CHANGELOG dos commits e usa a base (sem passo manual)

## [0.3.0] - 2026-11-28

### Added

- Roleta reformulada com roda de fatias (#409).
- Caixa de entrada em /notifications reformulada (#408).
- /meals e /meals/[id] reformulados (agenda e ficha).

## [0.2.2] - 2026-11-27

### Fixed
- **Ordem das novidades** — `/novidades` mostra a release mais recente primeiro; releases do mesmo dia desempatam por versão (0.2.1 antes de 0.2.0) e o aviso usa o mesmo critério

## [0.2.1] - 2026-11-27

### Changed
- **Publicação de novidades** — as notas de versões anteriores passam a aparecer em `/novidades` e só a versão mais recente gera aviso; a publicação passa a falhar de forma visível

## [0.2.0] - 2026-11-27

### Added
- **Aviso de novidades** — trigger `notify_release` em `release_notes` avisa todos os utilizadores (tipo `release`, respeita `system_updates`, idempotente por utilizador e versão), popup «Há novidades» e badge «Novo» no link «Novidades» (hook `useUnseenRelease`; visto em `localStorage` e na notificação lida)
- **Novidades** — `/novidades` e `/novidades/[version]` com as notas de release como newsletter (filtros por tipo, estado vazio com Tovi, markdown inline seguro), `GET /api/releases` público e paginado, link na navegação
- **Workflow git** — ramos `feat|fix|docs|chore/<slug>` → `dev` (squash) → `main` (merge commit), proteção de ramos e CI em PR para `dev` e `main` (#281-#282)
- **Supabase local** — baseline por timestamp (histórico em `migrations_legacy/`), MCP local, scripts `db:*` de backup, restauro e promoção, portas 553xx (#283-#287)
- **Cursor personalizado** — 8 cursores SVG 24 px (claro e escuro) em `public/cursors/`, tokens `--cursor-*` com fallback nativo e só com `pointer: fine`; estados grab/grabbing no mapa e `spin` na roleta
- **Marca** — logo cloche, mascote Tovi com 6 emotes, `ToviLoader`, favicon e ícones PWA (#286)
- **UX mobile** — E1 transversal (#288), admin em gaveta (#289), `EmptyState` com Tovi (#290), mapa mobile (#291), detalhe do restaurante (#292), wizard de formulários (#293), `/auth/*` (#294) e `/subscribe/*` (#295)
- **Global Search (Cmd+K)** — Real-time search across restaurants and public lists with keyboard shortcut
- **List Export** — Export lists as CSV, JSON, or formatted text
- **Error Boundary** — Graceful error handling with reset and home navigation
- **Accessibility (a11y)** — ARIA labels on all interactive elements in Navbar and SignIn
- **Bundle Optimization** — `optimizePackageImports` for lucide-react and supabase-js
- **CI/CD Pipeline** — GitHub Actions for test, build, typecheck, and lint

### Fixed
- **Permissões (mig 064)** — admins editam/eliminam qualquer restaurante/lista (página + dashboard); owners editam os seus; só admin elimina restaurantes; qualquer user logado cria restaurantes/listas. getListRole admin->owner, /api/users/me->isAdmin, página /admin/lists + rota. (276dd32)
- **API Routes** — Added null checks after `getServerClient()` in 8 routes to prevent 500 errors
- **Middleware** — Fixed redirect from `/auth/login` to `/auth/signin`
- **Tests** — Fixed 11 test failures across auth, hooks, and API tests

### Changed
- **Test Coverage** — Improved from 387 to 414 passing tests (100% pass rate)
- **Bundle Size** — Optimized shared bundle to 102kB

## [0.1.0] — 2026-06-13

### Added
- **Core Features** — Restaurant discovery, list management, reviews, user profiles
- **Authentication** — Supabase Auth with email/password, email verification, account lockout
- **Social** — Collaboration, comments, activity feed, meal scheduling
- **Subscriptions** — Stripe checkout with 3 tiers (Free, Premium, Pro)
- **Notifications** — In-app, email, push notifications with preferences
- **Marketing AI** — OpenAI GPT-4o-mini content generation
- **PWA** — Service Worker, offline fallback, install prompt
- **Admin Dashboard** — Stats, user management, content moderation
- **Testing** — 57 test files with Jest + React Testing Library
- **Storybook** — Component development environment
