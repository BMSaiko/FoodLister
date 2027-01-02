# Mutações: escritas do browser

Inventário de todas as escritas do browser no FoodLister, mantido pelo SP `foodlister-fluidez-acoes-imediatas-2026-12-22`. O teste de guarda `__tests__/docs/mutations-inventory.test.ts` percorre o código e falha se aparecer uma escrita num ficheiro que não esteja listado aqui.

- **Data:** 2026-12-26
- **Base:** `dev` `1f2ddfd`
- **Âmbito da varrimento:** `app` (exceto `app/api`), `components`, `hooks`, `libs`, `contexts`.
- **Classes:** `imediata` (o estado muda no toque, otimista com reversão), `formulário` (envio com validação do servidor), `longo` (processo com progresso próprio).
- **Chaves:** recursos do React Query em `libs/query/keys.ts`; eventos de escrita em `libs/query/invalidate.ts`.

## Ações imediatas

| Ação | Onde | Endpoint ou tabela | Chaves afetadas | Reversão | Teste |
|---|---|---|---|---|---|
| Gosto numa lista (alternância) | `components/ui/lists/LikeButton.tsx`, `components/ui/RestaurantManagement/ListCard.tsx`, `hooks/lists/useListLike.ts` | `POST /api/lists/[id]/like` | `viewer.lists`, `viewer.list` | volta ao coração e à contagem anteriores | `__tests__/components/lists/LikeButton.test.tsx`, `__tests__/components/lists/ListCard.test.tsx` |
| Seguir utilizador (alternância) | `hooks/users/useFollow.ts`, `app/users/[id]/page.tsx` | `POST /api/users/[id]/follow` | `viewer.follow`, `viewer.feed`, `viewer.profile` | volta ao estado de seguir anterior | `__tests__/hooks/users/useFollow.test.ts` |
| Adicionar a lista | `components/ui/RestaurantDetails/AddToList.tsx` | `POST /api/lists/[id]/restaurants` | `viewer.list` | retira o item adicionado | `__tests__/components/restaurant-details/AddToList.test.tsx` |
| Retirar da lista | `hooks/lists/useListDetail.ts`, `app/lists/[id]/page.tsx` | `DELETE /api/lists/[id]/restaurants/[rid]` | `viewer.list` | repõe o item na lista | `__tests__/app/listDetails.test.tsx` |
| Eliminar lista | `app/lists/[id]/page.tsx`, `components/ui/RestaurantManagement/ListCard.tsx` | `DELETE /api/lists/[id]` | `viewer.lists`, `viewer.feed`, `viewer.profile-lists` | o cartão reaparece na lista | `__tests__/app/listsPage.test.tsx` |
| Duplicar lista | `app/lists/[id]/page.tsx` | `POST /api/lists/[id]` | `viewer.lists` | sem otimização; estado de progresso no botão | `__tests__/app/listsPage.test.tsx` |
| Eliminar comentário | `components/ui/lists/ListComments.tsx` | `DELETE /api/lists/[id]/comments` | `viewer.list` | repõe o comentário | `__tests__/components/lists/ListComments.test.tsx` |
| Eliminar avaliação | `components/ui/RestaurantDetails/ReviewsFeed.tsx`, `app/restaurants/[id]/page.tsx`, `hooks/restaurants/useRestaurantDetail.ts` | `DELETE /api/reviews/[id]` | `viewer.restaurant`, `viewer.restaurants`, `viewer.restaurants-nearby`, `viewer.restaurants-map`, `viewer.feed`, `viewer.profile-reviews` | repõe a avaliação e a classificação | `__tests__/hooks/useRestaurantDetail.test.tsx`, `__tests__/components/ReviewsFeed.test.tsx` |
| Eliminar restaurante | `app/restaurants/[id]/page.tsx`, `components/ui/profile/sections/restaurants/UserRestaurantsSection.tsx`, `hooks/restaurants/useDeleteRestaurant.ts` | `DELETE /api/restaurants/[id]` | `viewer.restaurants`, `viewer.restaurants-nearby`, `viewer.restaurants-map`, `viewer.profile-restaurants` | navega logo; se falhar, o item reaparece | `__tests__/app/restaurantDelete.test.tsx`, `__tests__/components/profile/UserRestaurantsSection.test.tsx`, `__tests__/hooks/restaurants/useDeleteRestaurant.test.ts` |
| Aceitar ou recusar refeição | `app/meals/[id]/page.tsx`, `hooks/data/useScheduledMeals.ts` | `PATCH /api/meals/participants` | `viewer.meals`, `viewer.meal`, `viewer.feed`, `viewer.profile-meals` | volta ao estado anterior da participação | `__tests__/hooks/data/useScheduledMeals.test.ts`, `__tests__/app/mealDetails.test.tsx` |
| Eliminar refeição | `app/meals/[id]/page.tsx` | `DELETE /api/meals/[id]` | `viewer.meals`, `viewer.feed`, `viewer.profile-meals` | navega logo; se falhar, a refeição reaparece | `__tests__/app/mealDetails.test.tsx` |
| Retirar colaborador | `components/ui/lists/ListCollaborators.tsx` | `DELETE /api/lists/[id]/collaborators` | `viewer.list` | repõe o colaborador | `__tests__/components/lists/ListCollaborators.test.tsx` |
| Ler, ler todas e eliminar notificação | `hooks/data/useNotifications.ts`, `components/ui/navigation/NotificationsDropdown.tsx` | `PATCH /api/notifications`, `DELETE /api/notifications` | `viewer.notifications` (novo, passo 6), contador do sino | volta ao estado anterior; tocar por ler navega sem esperar | `__tests__/hooks/data/useNotifications.test.tsx` |
| Preferências de notificações | `hooks/data/useNotificationPreferences.ts` | `PUT /api/notifications/preferences` | `viewer.notifications` (novo, passo 6) | volta à preferência anterior | `__tests__/hooks/data/useNotificationPreferences.test.tsx` |
| Marcar notas de versão como lidas | `hooks/releases/useUnseenRelease.ts` | `notifications` (update direto) | nenhuma (melhor esforço) | nenhuma; o `localStorage` já regista a visita | `__tests__/hooks/useUnseenRelease.test.ts` |
| Privacidade do perfil | `app/users/[id]/page.tsx` | `PUT /api/users/me` | `viewer.profile` | volta ao campo anterior | `__tests__/app/users-page.test.tsx`, `__tests__/api/users-me-privacy.test.ts` |

## Reenvio automático sem ligação

Só estas ações ficam numa fila em `sessionStorage` e seguem sozinhas quando a rede volta (`libs/query/offlineQueue.ts`, `components/pwa/OfflineQueueSync.tsx`). A fila guarda o tipo, os ids, o estado desejado, o id do utilizador e a hora.

| Ação | Tipo na fila | Pedido reenviado |
|---|---|---|
| Gosto numa lista | `like` | `POST /api/lists/[id]/like` |
| Seguir utilizador | `follow` | `POST /api/users/[id]/follow` |
| Adicionar e retirar de lista | `list-item` | `POST /api/lists/[id]/restaurants`, `DELETE /api/lists/[id]/restaurants/[rid]` |
| Aceitar ou recusar refeição | `meal-answer` | `PATCH /api/meals/participants` |
| Ler uma notificação | `notification-read` | `PATCH /api/notifications` |
| Preferências de notificações | `preference` | `PUT /api/notifications/preferences` |

- Estados finais iguais ao confirmado não geram pedido.
- Ações com mais de 1 hora esperam que a pessoa escolha «Enviar agora» ou «Descartar».
- 401 pára a fila; 403, 404 e 409 descartam a ação e voltam a ler do servidor; 429 e 5xx repetem no máximo 3 vezes.
- Sair ou mudar de conta apaga a fila.
- Tudo o resto continua a exigir um toque.

## Formulários

| Ação | Onde | Endpoint ou tabela | Chaves afetadas | Reversão | Teste |
|---|---|---|---|---|---|
| Criar ou editar lista | `hooks/forms/useListForm.ts` | `lists` + relações (Supabase direto) | `viewer.lists`, `viewer.list` | campos mantêm valores; erro junto do botão; o insert leva um id do cliente — repetição devolve a lista existente com relações em upsert, id alheio mostra erro | `__tests__/hooks/forms/useListForm.test.ts` |
| Comentário novo e editado | `components/ui/lists/ListComments.tsx` | `POST/PUT /api/lists/[id]/comments` | `viewer.list` | o comentário aparece como «a enviar»; em falha, «não enviado» com Tentar/Descartar; o POST leva um id do cliente — repetição devolve a linha existente sem repetir notificações, id alheio dá 409, id inválido dá 400 | `__tests__/components/lists/ListComments.test.tsx`, `__tests__/api/lists/comments.test.ts` |
| Juntar colaborador | `components/ui/lists/ListCollaborators.tsx` | `POST /api/lists/[id]/collaborators` | `viewer.list` | campos mantêm valores | `__tests__/components/lists/ListCollaborators.test.tsx` |
| Avaliação: criar e editar | `components/ui/RestaurantDetails/ReviewForm.tsx` | `POST/PUT /api/reviews` | `viewer.restaurant`, `viewer.restaurants`, `viewer.restaurants-nearby`, `viewer.restaurants-map`, `viewer.feed` | campos e imagens mantêm valores; um só aviso | `__tests__/components/restaurant-details/ReviewForm.test.tsx` |
| Agendar refeição | `components/ui/RestaurantDetails/ScheduleMealModal.tsx`, `hooks/data/useScheduledMeals.ts` | `POST /api/meals/schedule` | `viewer.meals`, `viewer.feed` | campos e participantes mantêm valores; o POST leva um id do cliente — repetição devolve a refeição existente sem repetir participantes nem notificações, id alheio dá 409, id inválido dá 400 | `__tests__/components/restaurant-details/ScheduleMealModal.test.tsx`, `__tests__/api/meal-schedule.test.ts` |
| Editar refeição | `app/meals/[id]/page.tsx` | `PATCH /api/meals/[id]` | `viewer.meal` | campos mantêm valores | `__tests__/app/meals-page.test.tsx` |
| Definições do perfil | `hooks/data/useSettings.ts`, `app/users/settings/page.tsx` | `PUT /api/users/settings` | `viewer.profile` | campos mantêm valores; erro de carregar separado do de guardar | `__tests__/hooks/data/useSettings.test.ts` |
| Criar ou editar restaurante | `hooks/forms/useRestaurantForm.ts` | `restaurants` + relações (Supabase direto) | `viewer.restaurants`, `viewer.restaurant` | campos mantêm valores; relações só por diferença; o insert leva um id do cliente — repetição devolve o restaurante existente (cuisine em upsert, dietary/features só por diferença), id alheio mostra erro | `__tests__/hooks/forms/useRestaurantForm.test.ts` |
| Reportar | `components/ui/common/ReportButton.tsx` | `POST /api/reports` | nenhuma | o texto mantêm-se em memória até enviar | `__tests__/components/common/ReportButton.test.tsx` |
| Registo (autenticação) | `contexts/AuthContext.tsx` | Supabase Auth + `profiles` (insert) | sessão nova | só guarda de duplo envio | `__tests__/contexts/AuthContext.test.tsx` |
| Verificação de email | `libs/verification.ts` | `profiles` (update) | `viewer.profile` | só guarda de duplo envio | `__tests__/libs/verification.test.ts` |

## Processos longos

| Ação | Onde | Endpoint ou tabela | Chaves afetadas | Reversão | Teste |
|---|---|---|---|---|---|
| Importar do Google Maps | `components/restaurant/GoogleMapsBatchImport.tsx` | POST em lote | `viewer.restaurants`, `viewer.restaurants-nearby` | progresso próprio; sem otimização | `__tests__/components/restaurant/GoogleMapsBatchImport.test.tsx` |
| Carregar imagens | `hooks/forms/useImageUpload.ts`, `utils/cloudinaryConverter.ts` | Cloudinary | nenhuma (estado do formulário) | progresso próprio; imagens mantêm-se em falha | `__tests__/hooks/forms/useImageUpload.test.ts` |

## Fora de âmbito

Marcados aqui para o inventário ficar completo; não são cobertos por este SP.

| Área | Onde |
|---|---|
| Admin | `app/admin/`, `components/admin/`, `libs/admin.ts` |
| Marketing | `libs/marketing.ts`, `hooks/marketing/` |
| Preços | `app/pricing/` |
| Subscrições | `libs/stripe.ts` |
| IA | `libs/ai.ts` |
| Service worker (sem escritas de dados) | `components/pwa/ServiceWorkerManager.tsx` |

## Lado do servidor (não é escrita do browser)

As rotas em `app/api/` são os endpoints que as escritas do browser atingem; correm no servidor. Estas libs também correm só no servidor, chamadas por rotas: `libs/auth.ts`, `libs/activity.ts`, `libs/notifications/service.ts`, `libs/restaurantRating.ts`.

## Infra-estrutura (não é escrita do utilizador)

`libs/query/offlineQueue.ts` (reenvio, ver acima), `libs/apiClient.ts` (helpers `post`/`put`/`patch`/`del`), `hooks/auth/useApiClient.ts`, `hooks/auth/usePublicApiClient.ts`, `hooks/data/useApiMutation.ts` (SP `poda`), `libs/cache.ts`, `libs/rate-limit.ts`. As chamadas `.delete(key)` de `Map`/`Set` (com argumento) não são escritas de dados e o teste de guarda não as apanha.