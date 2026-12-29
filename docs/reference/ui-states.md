# Matriz de estados de UI (ui-states)

Cada página do FoodLister tem um estado de carregamento, vazio, erro e não encontrado. Esta matriz é o inventário: o que há hoje e o alvo deste programa (`fluidez-estados-transicoes`). O teste `__tests__/docs/ui-states.test.ts` falha se existir uma `page.*` fora da matriz ou uma linha sem página.

## Como ler

- **loading atual**: o que aparece durante o carregamento da rota — o `loading.tsx` próprio ou o do segmento mais próximo que o tenha (herança), com o componente real.
- **vazio / erro / não encontrado**: componente ou comportamento atual; «n/a» com o motivo.
- **alvo skeleton**: o skeleton que a rota passa a ter (passo 4) ou «nenhum» para páginas estáticas e formulários.

Herança de `loading.tsx`: o `loading.tsx` de um segmento envolve a página desse segmento e as descendentes; uma rota sem o seu mostra o do ancestor mais próximo. A semântica exata em navegação direta confirma-se empiricamente no passo 4.

404: nenhum `loading.tsx` novo acima de um segmento que chame `notFound()` no servidor (armadilha registada no SP). `/novidades/[version]` já chama `notFound()` e não tem `loading.tsx` próprio.

## Matriz (44 páginas)

| rota | loading atual | vazio | erro | não encontrado | alvo skeleton |
|---|---|---|---|---|---|
| `/` | `loading.tsx` próprio no grupo `(home)`: HomeSkeleton + `status === 'loading'` inline | n/a — casa estática | `status === 'error'` → `return null` (ecrã vazio) | n/a | skeleton da home (HomeSkeleton) |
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
| `/auth/callback` | herda raiz (PageLoader) | n/a — redirect | n/a — redirect | n/a | nenhum — redirect |
| `/auth/debug` | herda raiz (PageLoader) | n/a — ferramenta de dev | loading local | n/a | nenhum — ferramenta de dev |
| `/auth/reset-password` | herda raiz (PageLoader) | n/a — formulário | ToviLoader (sessão) + Suspense | n/a | nenhum — formulário |
| `/auth/signin` | herda raiz (PageLoader) | n/a — formulário | ToviLoader + Suspense | n/a | nenhum — formulário |
| `/auth/signup` | herda raiz (PageLoader) | n/a — formulário | ToviLoader + Suspense | n/a | nenhum — formulário |
| `/auth/verify/email` | herda raiz (PageLoader) | n/a — estado | ToviLoader (estado) | n/a | nenhum — estado |
| `/auth/verify/success` | herda raiz (PageLoader) | n/a — estática | n/a | n/a | nenhum — estática |
| `/feed` | `loading.tsx`: skeleton grelha | EmptyState (ui) «Ainda sem atividade» | EmptyState «Não conseguimos carregar o feed» + detalhe técnico `${error}` + tentar novamente | n/a | skeleton do feed (existe) |
| `/lists` | `loading.tsx`: skeleton grelha | escrito à mão (ícone âmbar) | escrito à mão `role="alert"` «Não foi possível carregar as listas» + «Tentar de novo» | n/a | skeleton das listas (existe) |
| `/lists/create` | herda `/lists` (skeleton) | n/a — formulário | ToviLoader (CreateList) | n/a | nenhum — formulário |
| `/lists/[id]` | `loading.tsx`: ToviLoader centrado | n/a — detalhe | mostra «não encontrado» também com falha de rede ou servidor | confundido com erro | skeleton do detalhe |
| `/lists/[id]/edit` | herda `/lists/[id]` (Tovi) | n/a — formulário | ToviLoader (EditList) | n/a | nenhum — formulário |
| `/map` | herda raiz (PageLoader) | n/a — mapa | `Erro ao carregar mapa: ${error}` (vermelho) | n/a | skeleton do mapa |
| `/marketing` | herda raiz (PageLoader) | n/a — estática | n/a | n/a | nenhum — estática |
| `/meals` | `loading.tsx`: ToviLoader centrado | EmptyState (ui) «Nenhuma refeição agendada» | escrito à mão `role="alert"` + «Tentar de novo»; `return null` enquanto a sessão resolve | n/a | skeleton das refeições |
| `/meals/[id]` | `loading.tsx`: ToviLoader centrado | n/a — detalhe | ToviLoader + ErrorBoundary | confundido com erro | skeleton do detalhe |
| `/notifications` | herda raiz (PageLoader) | EmptyState (ui) | ignora o `error` do `useNotifications` → mostra o estado vazio | n/a | skeleton das notificações (SkeletonItem inline) |
| `/novidades` | herda raiz (PageLoader) | lista vazia se a leitura falhar | `console.error` → devolve lista vazia | n/a | skeleton da lista |
| `/novidades/[version]` | herda raiz (PageLoader) | n/a — estática | n/a | `notFound()` se a nota não existe; versão inválida → `return null` (ecrã vazio, não 404) | nenhum — estática |
| `/pricing` | herda raiz (PageLoader) | n/a — estática | n/a | n/a | nenhum — estática |
| `/restaurants` | `loading.tsx`: skeleton grelha | escrito à mão | escrito à mão `text-white/40`, sem nova tentativa | n/a | skeleton dos restaurantes (existe) |
| `/restaurants/create` | herda `/restaurants` (skeleton) | n/a — formulário | ToviLoader (CreateRestaurant) | n/a | nenhum — formulário |
| `/restaurants/[id]` | `loading.tsx`: ToviLoader centrado | n/a — detalhe | `useRestaurantDetail`: resposta não-ok → `notFound` | confundido com erro | skeleton do detalhe |
| `/restaurants/[id]/edit` | `loading.tsx`: ToviLoader centrado | n/a — formulário | ToviLoader (EditRestaurant) | n/a | nenhum — formulário |
| `/restaurants/no-coords` | herda `/restaurants` (skeleton) | escrito à mão (`length === 0`) | `Erro ao carregar: ${error}` (vermelho) | n/a | skeleton da grelha |
| `/roulette` | `loading.tsx`: RouletteSkeleton, partilhado com o estado `loading` da página (`RouletteGridPlaceholder`) | escrito à mão «Sem restaurantes»/«Sem resultados» | só consola → fica «Sem restaurantes» | n/a | skeleton da roleta (RouletteSkeleton) |
| `/subscribe/canceled` | herda raiz (PageLoader) | n/a — estática | ícone de erro estático (pagamento cancelado) | n/a | nenhum — estática |
| `/subscribe/success` | herda raiz (PageLoader) | n/a — estática | n/a | n/a | nenhum — estática |
| `/unauthorized` | herda raiz (PageLoader) | n/a — estática | n/a | n/a | nenhum — estática |
| `/users/[id]` | `loading.tsx`: PageLoader ecrã inteiro | n/a — perfil | `error` ou «Perfil não encontrado» (erro mostrado como não encontrado) | `error.tsx` + `not-found.tsx` existem (tema claro) | skeleton do perfil |
| `/users/settings` | `loading.tsx`: ToviLoader centrado | n/a — formulário | ToviLoader; `!user` → `return null` | n/a | skeleton das definições (SettingsSkeleton) |
| `/users/settings/notifications` | herda `/users/settings` (Tovi) | n/a — formulário | ToviLoader sm | n/a | skeleton das preferências (NotificationsSkeleton) + `loading.tsx` próprio |

## Resumo

- 18 `loading.tsx`: 3 skeletons (`/feed`, `/lists`, `/restaurants`), 2 PageLoader (raiz, `/users/[id]`), 13 ToviLoader centrado.
- 26 rotas sem `loading.tsx` próprio herdam do ancestor mais próximo; a raiz (`app/loading.tsx`, PageLoader ecrã inteiro) cobre todas.
- Erro confundido com não encontrado: `/lists/[id]`, `/meals/[id]`, `/restaurants/[id]`, `/users/[id]`.
- Detalhe técnico visível: `/feed`, `/map`, `/restaurants/no-coords` e admin (`Erro: ${error}`).
- Só `/users/[id]` tem `error.tsx` e `not-found.tsx`; `app/error.tsx`, `app/not-found.tsx` e `app/global-error.tsx` criam-se no passo 5.
- Estados vazios: `components/ui/EmptyState` em `/feed`, `/meals`, `/notifications`; escritos à mão em `/lists`, `/restaurants`, `/restaurants/no-coords`, `/roulette`.

