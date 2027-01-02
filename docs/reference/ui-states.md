# Matriz de estados de UI (ui-states)

Cada página do FoodLister tem um estado de carregamento, vazio, erro e não encontrado. Esta matriz é o inventário: o que há hoje e o alvo deste programa (`fluidez-estados-transicoes`). O teste `__tests__/docs/ui-states.test.ts` falha se existir uma `page.*` fora da matriz ou uma linha sem página.

## Como ler

- **loading atual**: o que aparece durante o carregamento da rota — o `loading.tsx` próprio ou o do segmento mais próximo que o tenha (herança), com o componente real.
- **vazio / erro / não encontrado**: componente ou comportamento atual; «n/a» com o motivo.
- **alvo skeleton**: o skeleton que a rota passa a ter (passo 4) ou «nenhum» para páginas estáticas e formulários.

Herança de `loading.tsx`: o `loading.tsx` de um segmento envolve a página desse segmento e as descendentes; uma rota sem o seu mostra o do ancestor mais próximo.

404: nenhum `loading.tsx` acima de um segmento que chame `notFound()` no servidor — a resposta já começou e o `notFound()` responde 200 (armadilha registada no SP). O `app/loading.tsx` raiz foi removido por causa de `/novidades/[version]`, que chama `notFound()` após load assíncrono. Medido com `curl` no build de produção: `/novidades/abc`, `/novidades/1.0.0`, `/novidades/99.99.99` → 404; `/novidades` → 200; URL inexistente → 404. As páginas client (auth/*, marketing, pricing, subscribe/*) não suspendem no servidor, por isso nunca tiveram fallback real.

## Matriz (44 páginas)

| rota | loading atual | vazio | erro | não encontrado | alvo skeleton |
|---|---|---|---|---|---|
| `/` | `loading.tsx` próprio no grupo `(home)`: HomeSkeleton + `status === 'loading'` inline | n/a — casa estática | ramo de erro do RoletaDeck com «Tentar de novo»; Stats degrada para `null` (decisão do autor) | n/a | skeleton da home (HomeSkeleton) |
| `/admin` | `loading.tsx` próprio: AdminDashboardSkeleton + early return `loading && !stats` | n/a — dashboard | ErrorBoundary + `Erro: ${error}` | n/a | skeleton do dashboard (AdminDashboardSkeleton) |
| `/admin/lists` | `loading.tsx` próprio: AdminTableSkeleton + early return `loading` | n/a — tabela | `Erro: ${error}` (texto vermelho) | n/a | skeleton de tabela (AdminTableSkeleton) |
| `/admin/marketing` | `loading.tsx` próprio: AdminMarketingSkeleton + early return `loading && !data` | n/a — analytics | ErrorBoundary | n/a | skeleton de analytics (AdminMarketingSkeleton) |
| `/admin/marketing/campaigns` | `loading.tsx` próprio: AdminCampaignsSkeleton + early return `loading && campaigns.length === 0` | n/a — tabela | ErrorBoundary | n/a | skeleton de cartões (AdminCampaignsSkeleton) |
| `/admin/marketing/posts` | `loading.tsx` próprio: AdminPostsSkeleton + early return `loading && posts.length === 0` | n/a — tabela | ErrorBoundary | n/a | skeleton de cartões (AdminPostsSkeleton) |
| `/admin/reports` | `loading.tsx` próprio: AdminRowsSkeleton dividido + early return `loading && reports.length === 0` | n/a — tabela | `Erro: ${error}` | n/a | skeleton de linhas (AdminRowsSkeleton) |
| `/admin/restaurants` | `loading.tsx` próprio: AdminCardsSkeleton + early return `loading` | n/a — tabela | `Erro: ${error}` | n/a | skeleton de cartões (AdminCardsSkeleton) |
| `/admin/reviews` | `loading.tsx` próprio: AdminRowsSkeleton com imagem + early return `loading` | n/a — tabela | `Erro: ${error}` | n/a | skeleton de linhas (AdminRowsSkeleton) |
| `/admin/statistics` | `loading.tsx` próprio: AdminStatisticsSkeleton + early return `loading` | texto «Sem dados disponíveis» | `Erro: ${error}` | n/a | skeleton de estatísticas (AdminStatisticsSkeleton) |
| `/admin/users` | `loading.tsx` próprio: AdminTableSkeleton + early return `loading` | n/a — tabela | `Erro: ${error}` | n/a | skeleton de tabela (AdminTableSkeleton) |
| `/admin/users/[id]` | `loading.tsx` próprio: AdminUserDetailSkeleton + early return `loading` | n/a — detalhe | ErrorBoundary + `Erro: ${error}` | n/a | skeleton de detalhe (AdminUserDetailSkeleton) |
| `/auth/callback` | nenhum — página client (raiz removida: armadilha 404) | n/a — redirect | n/a — redirect | n/a | nenhum — redirect |
| `/auth/debug` | nenhum — página client (raiz removida) | n/a — ferramenta de dev | loading local | n/a | nenhum — ferramenta de dev |
| `/auth/reset-password` | nenhum — página client (raiz removida) | n/a — formulário | ToviLoader (sessão) + Suspense | n/a | nenhum — formulário |
| `/auth/signin` | nenhum — página client (raiz removida) | n/a — formulário | ToviLoader + Suspense | n/a | nenhum — formulário |
| `/auth/signup` | nenhum — página client (raiz removida) | n/a — formulário | ToviLoader + Suspense | n/a | nenhum — formulário |
| `/auth/verify/email` | nenhum — página client (raiz removida) | n/a — estado | ToviLoader (estado) | n/a | nenhum — estado |
| `/auth/verify/success` | nenhum — página client (raiz removida) | n/a — estática | n/a | n/a | nenhum — estática |
| `/feed` | `loading.tsx`: FeedSkeleton + early return na página | EmptyState (ui) «Ainda sem atividade» | ErrorState com «Tentar de novo», sem texto técnico | n/a | skeleton do feed (FeedSkeleton) |
| `/lists` | `loading.tsx`: ListsSkeleton + ramo `loading` da página + fallback do Suspense | EmptyState (ui) «Ainda não tens listas» / «Sem resultados» (pesquisa) + criar / limpar pesquisa | escrito à mão `role="alert"` «Não foi possível carregar as listas» + «Tentar de novo» (mantido, conforme §4) | n/a | skeleton das listas (ListsSkeleton) |
| `/lists/create` | herda `/lists` (skeleton) | n/a — formulário | ToviLoader (CreateList) | n/a | nenhum — formulário |
| `/lists/[id]` | `loading.tsx`: ListDetailSkeleton + ramo `loading` da página | n/a — detalhe | ErrorState com «Tentar de novo» | `notFound` → EmptyState (distinguível do erro) | skeleton do detalhe (ListDetailSkeleton) |
| `/lists/[id]/edit` | herda `/lists/[id]` (ListDetailSkeleton) | n/a — formulário | ToviLoader (EditList) | n/a | nenhum — formulário |
| `/map` | `loading.tsx` próprio: MapSkeleton + pulse no ramo de loading | n/a — mapa; o sheet tem texto simples («Nenhum resultado.»), não é ecrã vazio (decisão) | ErrorState com «Tentar de novo»; no sheet, `role="alert"` escrito à mão com nova tentativa | n/a | skeleton do mapa (MapSkeleton) |
| `/marketing` | nenhum — página client (raiz removida) | n/a — estática | n/a | n/a | nenhum — estática |
| `/meals` | `loading.tsx`: MealsSkeleton + fallback do Suspense + ramo da sessão (`viewerId === undefined`) | EmptyState (ui) «Nenhuma refeição agendada»; vista filtrada «Sem resultados com estes filtros» + «Ver todas» | escrito à mão `role="alert"` + «Tentar de novo» (mantido, conforme §4) | n/a | skeleton das refeições (MealsSkeleton) |
| `/meals/[id]` | `loading.tsx`: MealDetailSkeleton + ramo `loading` da página | n/a — detalhe | ErrorState com «Tentar de novo»; 401/403 → não encontrado (não são erro) | `notFound` → EmptyState (distinguível do erro) | skeleton do detalhe (MealDetailSkeleton) |
| `/notifications` | `loading.tsx` próprio: NotificationsFeedSkeleton + `NotificationsListSkeleton` no ramo da página | EmptyState (ui) | ErrorState com «Tentar de novo» | n/a | skeleton das notificações (NotificationsFeedSkeleton) |
| `/novidades` | nenhum — página server com cache (raiz removida) | EmptyState (ui) no ReleaseFeed | `failed` → NovidadesError sobre o ErrorState | n/a | nenhum — lista com cache |
| `/novidades/[version]` | nenhum — raiz removida (armadilha 404) | n/a — estática | n/a | `notFound()` → 404 real (curl medido: `/abc`, `/1.0.0`, `/99.99.99`) | nenhum — estática |
| `/pricing` | nenhum — página client (raiz removida) | n/a — estática | n/a | n/a | nenhum — estática |
| `/restaurants` | `loading.tsx`: RestaurantsSkeleton + ramo da página + fallback do Suspense | EmptyState (ui) «Ainda não há restaurantes» / «Sem resultados» (filtros) + limpar filtros | ErrorState com «Tentar de novo» | n/a | skeleton dos restaurantes (RestaurantsSkeleton) |
| `/restaurants/create` | herda `/restaurants` (skeleton) | n/a — formulário | ToviLoader (CreateRestaurant) | n/a | nenhum — formulário |
| `/restaurants/[id]` | `loading.tsx`: RestaurantDetailSkeleton + ramo `loading` da página | n/a — detalhe | ErrorState com «Tentar de novo» (`useRestaurantDetail` distingue `notFound`/`error`) | `notFound` → EmptyState | skeleton do detalhe (RestaurantDetailSkeleton) |
| `/restaurants/[id]/edit` | `loading.tsx`: ToviLoader md (formulário, mantido) | n/a — formulário | ToviLoader (EditRestaurant) | n/a | nenhum — formulário |
| `/restaurants/no-coords` | herda `/restaurants` (skeleton) | EmptyState (ui) «Todos os restaurantes têm coordenadas» + «Ver restaurantes» | ErrorState com «Tentar de novo» | n/a | skeleton da grelha (RestaurantsSkeleton) |
| `/roulette` | `loading.tsx`: RouletteSkeleton, partilhado com o ramo `loading` da página (`RouletteGridPlaceholder`) | EmptyState (ui) «Sem resultados» (filtros) / «Ainda não há restaurantes» + limpar filtros / «Ver listas» | ErrorState com «Tentar de novo» | n/a | skeleton da roleta (RouletteSkeleton) |
| `/subscribe/canceled` | nenhum — página client (raiz removida) | n/a — estática | ícone de erro estático (pagamento cancelado) | n/a | nenhum — estática |
| `/subscribe/success` | nenhum — página client (raiz removida) | n/a — estática | n/a | n/a | nenhum — estática |
| `/unauthorized` | nenhum — página server estática (raiz removida) | n/a — estática | n/a | n/a | nenhum — estática |
| `/users/[id]` | `loading.tsx`: ProfileSkeleton + ramo `loading` da página | EmptyState (ui) nas secções do perfil (pt-PT); ramo de erro → ErrorState com retry | ErrorState com «Tentar de novo»; `error.tsx`/`not-found.tsx` refeitos sobre os componentes partilhados | `notFound` → EmptyState | skeleton do perfil (ProfileSkeleton) |
| `/users/settings` | `loading.tsx` próprio: SettingsSkeleton + ramo `loading` da página | n/a — formulário | ToviLoader; `!user` → `return null` | n/a | skeleton das definições (SettingsSkeleton) |
| `/users/settings/notifications` | `loading.tsx` próprio: NotificationsSkeleton + ramo `loading` da página | n/a — formulário | ToviLoader sm | n/a | skeleton das preferências (NotificationsSkeleton) |

## Resumo

- 28 `loading.tsx`: 25 skeletons de rota (as 13 rotas de medição, 11 admin e settings/preferências) e 3 ToviLoader em formulários de criação/edição (`/lists/create`, `/restaurants/create`, `/restaurants/[id]/edit`).
- O `app/loading.tsx` raiz foi removido: estava acima de `/novidades/[version]`, que chama `notFound()` após load assíncrono (armadilha: resposta já iniciada → 200 em vez de 404). As rotas client que dele heredavam não suspendem no servidor e nunca tiveram fallback real; a lista `/novidades` (server, com cache) fica sem fallback.
- Erro confundido com não encontrado: resolvido em `/lists/[id]`, `/meals/[id]`, `/restaurants/[id]` e `/users/[id]` (ErrorState/EmptyState distinguíveis; 401/403 → não encontrado no detalhe de refeição).
- Detalhe técnico visível: só admin (`Erro: ${error}`) — estados partilhados, sem redesenho (§5).
- Raiz: `app/error.tsx`, `app/not-found.tsx` e `app/global-error.tsx` existem (criados no passo 5; o `ssr-metadata` reutiliza-os).
- Vazios unificados no `EmptyState` (ui) com texto e ação por caso (passo 6): `/lists`, `/restaurants`, `/restaurants/no-coords`, `/roulette`, `/meals` (vista filtrada), secções do perfil e `RestaurantList/RestaurantGrid.tsx`. Ficam fora: o sheet do `/map` (texto simples em painel auxiliar), o modal `RestaurantRoulette` (fronteira roleta-aleatorio-ux) e a lista da poda (`NotificationEmptyState`, `common/EmptyState`, `RestaurantGrid.jsx`, `RestaurantsList.jsx` — sem consumidores fora dela). O `NotificationsDropdown` usa «Tudo limpo!» sem ação (estado positivo, excepção registada).
- Estados vazios: `components/ui/EmptyState` único em `/feed`, `/meals`, `/notifications`, `/novidades` (ReleaseFeed), `/lists/[id]`, `/meals/[id]`, `/restaurants/[id]`, `/users/[id]`; escritos à mão mantidos em `/lists`, `/restaurants`, `/restaurants/no-coords` e `/roulette` (conformes §4: título + nova tentativa/limpar) — migram no passo 6.