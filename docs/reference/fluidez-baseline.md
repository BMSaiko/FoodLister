# Fluidez: medição de base

Medição reproduzível de feedback e INP da navegação, partilhada pelos SPs do programa `foodlister-fluidez-2026-12-22`.

- **Data:** 2026-12-23
- **Commit da app:** `7c90fd8` (`dev`, v0.5.0), antes de qualquer alteração de comportamento
- **Comando:** `npm run perf:nav`
- **Máquina:** Intel Core i7-7700HQ a 2.80 GHz, Linux, Node 26.14.0, Chromium do Playwright 1.60
- **Condições:** build de produção, 390x844, toque, CPU 4x mais lenta, `/api` e Supabase intercetados; no feedback, respostas `_rsc` atrasadas 1500 ms

## Antes

Feedback: do `pointerdown` à primeira frame com o separador marcado, 10 toques por separador. Orçamento: p95 < 100 ms.

| Separador | p50 (ms) | p95 (ms) |
|---|---|---|
| Home | 2973 | 3672 |
| Restaurantes | 1926 | 3129 |
| Mapa | 2354 | 3078 |
| Listas | 2086 | 4531 |

INP por passo do percurso. Orçamento: ≤ 200 ms.

| Toque | INP (ms) |
|---|---|
| Restaurantes | 80 |
| Mapa | 72 |
| Listas | 88 |
| Restaurantes | 80 |
| Restaurantes, já ativo | sem valor: o toque recarrega o documento |

## Depois

Duas corridas completas e seguidas de `npm run perf:nav`, na mesma máquina e condições, com o separador marcado no `pointerdown`. A tabela mostra o pior valor das duas.

| Separador | p50 (ms) | p95 (ms) |
|---|---|---|
| Home | 45 | 70 |
| Restaurantes | 45 | 47 |
| Mapa | 45 | 46 |
| Listas | 45 | 46 |

| Toque | INP (ms) |
|---|---|
| Restaurantes | 80 |
| Mapa | 40 |
| Listas | 64 |
| Restaurantes | 40 |
| Restaurantes, já ativo | 40 |

O instrumento mudou entre o «Antes» e o «Depois»:

- `measureFeedback` acaba na apresentação do evento durante o qual o sinal aparece, e não na do `click`. Com a marcação no `click`, os dois métodos deram o mesmo valor em 16 toques.
- O toque passou a manter o dedo pousado 80 ms (`tapWithFinger`). O «Antes» usou `touchscreen.tap`, que pousa e levanta sem intervalo; com marcação no `click`, os 80 ms somam-se ao feedback.
- Com `touchscreen.tap`, marcar no `pointerdown` não traz ganho, porque o `click` é tratado antes da primeira frame: em 12 pares com o browser acabado de abrir, a mediana foi 92 ms antes e 100 ms depois, e Home ficou acima de 100 ms.

## Voltar atrás: antes

- **Data:** 2026-12-23
- **Commit da app:** `979bc81` (`dev` `3ecbeb7` mais as correções já feitas neste ramo), antes da cache partilhada
- **Comando:** `npx playwright test -c playwright.perf.config.ts back`
- **Condições:** as mesmas de cima, com sessão iniciada; `/api` sem atraso à ida e com 1500 ms ao voltar e avançar; 10 amostras por ecrã, nenhuma descartada
- **Carga:** outros processos usaram a máquina durante a medição; a pressão de CPU por amostra foi de 2 % a 69 %. Os tempos perto de 1500 ms são dominados pelo atraso da rede simulada

Conteúdo: de `history.back()` à primeira frame com o cartão de origem. Avançar: de `history.forward()` ao título do detalhe. Desvio: diferença máxima, em px, da posição do cartão tocado. Orçamento: p95 < 100 ms, desvio até 4 px, 0 pedidos.

| Ecrã | Conteúdo p50 (ms) | Conteúdo p95 (ms) | Avançar p95 (ms) | Desvio (px) | Pedidos ao voltar (máx.) | Ordem ou cartões visíveis diferentes |
|---|---|---|---|---|---|---|
| `/restaurants` | 1791 | 1911 | 2011 | perdido | 3 | 10 de 10 |
| `/lists` | 1950 | 3110 | 2081 | 6175 | 1 | 10 de 10 |
| `/lists/[id]` | 1726 | 2037 | 1925 | 220 | 5 | 10 de 10 |
| `/feed` | 1548 | 1557 | 1576 | perdido | 2 | 10 de 10 |
| `/meals` | 1607 | 1685 | 1622 | 1616 | 1 | 10 de 10 |
| `/users/[id]`, restaurantes | 132 | 238 | 1689 | 0 | 2 | 0 de 10 |

«Perdido»: em pelo menos uma amostra o cartão tocado já não estava na página ao voltar.

| Passo do percurso | INP (ms), orçamento 200 |
|---|---|
| Abrir detalhe | 224 |
| Abrir filtros | 136 |
| Filtrar | 168 |
| Abrir segundo detalhe | 80 |

Antes de `979bc81`, `/lists/[id]` não era mensurável: um ciclo infinito de renders em `RestaurantFilters` impedia a navegação para o restaurante de concluir.

## Voltar atrás: depois

- **Data:** 2026-12-23
- **Commit da app:** `49a8a2e`
- **Condições:** as mesmas do «antes», 10 amostras por ecrã, nenhuma descartada; pressão de CPU por amostra de 0 % a 3 %
- **Mudança no método:** antes de cada amostra, fora do tempo medido, o teste recolhe a memória deixada pelos `page.goto` anteriores (`collectGarbage`). Sem isso, `/restaurants` subia de 51 para 101 ms ao longo de 10 amostras. Em 12 voltas seguidas no mesmo documento os nós ficaram estáveis, por isso não é uma fuga da app. O «antes» não tinha esta recolha

| Ecrã | Conteúdo p50 (ms) | Conteúdo p95 (ms) | Avançar p95 (ms) | Desvio (px) | Pedidos ao voltar (máx.) | Ordem ou cartões visíveis diferentes |
|---|---|---|---|---|---|---|
| `/restaurants` | 51 | 55 | 41 | 0 | 0 | 0 de 10 |
| `/lists` | 41 | 45 | 50 | 0 | 0 | 0 de 10 |
| `/lists/[id]` | 56 | 60 | 38 | 0 | 0 | 0 de 10 |
| `/feed` | 32 | 34 | 36 | 0 | 0 | 0 de 10 |
| `/meals` | 39 | 54 | 30 | 0 | 0 | 0 de 10 |
| `/users/[id]`, restaurantes | 43 | 48 | 37 | 0 | 0 | 0 de 10 |

| Passo do percurso | INP (ms), máximo de 3 execuções, orçamento 200 |
|---|---|
| Abrir detalhe | 80 |
| Abrir filtros | 56 |
| Filtrar | 64 |
| Abrir segundo detalhe | 48 |

## Ações imediatas: antes

- **Data:** 2026-12-26
- **Commit da app:** `8404f28` (ramo `agent/foodlister-fluidez-acoes-imediatas`, a partir de `main`)
- **Comando:** `PERF_SAMPLES=10 npx playwright test -c playwright.perf.config.ts actions`
- **Condições:** as mesmas de cima, com as respostas das escritas atrasadas 1500 ms; 10 amostras por ação

Feedback: do toque à primeira frame com alteração visível. Orçamento: p95 < 100 ms. A base ainda não tem `actionError`, `actionToast` nem `useOptimisticAction` (passo 4 do SP), por isso o tempo é dominado pelo atraso da rede simulada.

| Ação | p50 (ms) | p95 (ms) |
|---|---|---|
| Like | 1627 | 1784 |
| Ler notificação | 1677 | 1726 |
| Eliminar notificação | 1677 | 1710 |

INP no caminho de falha. Orçamento: ≤ 200 ms.

| Passo em falha | INP (ms) |
|---|---|
| Like | 112 |
| Ler notificação | 80 |
| Eliminar notificação | 72 |

Em falha, `retryWarnings` é 0: a base não tem aviso de repetição, e o toast suave «Tentar de novo» falha na base — esperado, é o que o SP corrige. O INP em falha cumpre o orçamento; o problema não é a resposta, é a falta de estado.

Duas ações não funcionam no mobile (fora do âmbito deste SP; reportadas à app):

1. **Adicionar a uma lista** — o único caminho mobile é o menu «Mais ações» (`HeroSection.tsx:277`). O toque em «List 0» (renderizado num portal para o `body`) perde-se: o menu fecha no `mousedown` fora do `wrapRef` (`RestaurantActions.tsx:46-58`) e desmonta o `AddToList` antes do `click`, pelo que o POST não dispara (`postFired=false`).
2. **RSVP de refeição** — a barra de RSVP (`app/meals/[id]/page.tsx:437-441`, `bottom-0 z-40`) fica por baixo da Navbar: o centro de «Confirmar Presença» não é tocável e o teste fica pendurado no `restingPoint`. A barra do restaurante usa `bottom-[calc(var(--bottom-nav-h)+…)]` (`HeroSection.tsx:~265`); a barra da refeição não tem offset.

## Ações imediatas: depois

- **Data:** 2026-12-27
- **Commit da app:** `dbeb92e` (ramo `agent/foodlister-fluidez-acoes-imediatas`)
- **Comando:** `npm run perf:nav` (acções por defeito, 10 amostras)
- **Condições:** as mesmas de cima, com as respostas das escritas atrasadas 1500 ms e intercetadas; 10 amostras por ação, nenhuma descartada
- **Mudança no método:** antes do loop de cada ação, 1 repetição não medida (warmup), pelo precedente `collectGarbage` do «Voltar atrás»; o SP permite ≥10 repetições e o limite e o atraso ficaram inalterados. Sem warmup (20 amostras) os valores são os mesmos (44/47, 59/76, 58/90): o warmup só retira o primeiro toque frio (JIT, 145–148 ms em «ler») da amostra

Feedback: do toque à primeira frame com alteração visível. Orçamento: p95 < 100 ms. Com `useOptimisticAction` o feedback já não espera a rede; as ações disparam no `pointerdown` (preview, com reversão no `cancelPreview`) e o re-render é síncrono, por isso a retenção de 80 ms do `tapWithFinger` já não entra na medição.

| Ação | p50 (ms) | p95 (ms) |
|---|---|---|
| Like | 44 | 47 |
| Ler notificação | 59 | 75 |
| Eliminar notificação | 56 | 61 |

O orçamento cumpre-se nas três ações (p95 47/75/61 < 100), ao contrário do «antes» (~1700 ms, dominado pela rede): o ganho é de ~30x. A medição intermédia de 2026-12-26 (`d60f1a0`, sem warmup e antes da correção `7a2fcb8`) dava 128/186, 178/244 e 175/212: o re-render síncrono no `pointerdown` é o que traz os p50 para baixo de 60 ms.

INP no caminho de falha. Orçamento: ≤ 200 ms.

| Passo em falha | INP (ms) |
|---|---|
| Like | 168 |
| Ler notificação | 104 |
| Eliminar notificação | 128 |

Em falha, `retryWarnings` é 1 em todas as ações (o «antes» era 0) e o INP cumpre o orçamento. Add-to-list e RSVP de refeição continuam sem funcionar no mobile — os mesmos dois bugs do «antes», fora do âmbito deste SP; não foram medidos.

Dogfood manual, com as respostas intercetadas (nenhuma escrita real): 5 toques rápidos no like produzem 1 POST, porque a fila `DesiredStateQueue` coalesce para o último estado desejado, e o estado final fica consistente; em falha, o estado reverte e o toast oferece repetição; em rede lenta (60 ms) o ponto de feedback aparece na hora.

## Reutilizar

`e2e/perf/interaction.ts` exporta `mockBackend`, `signIn` (sessão simulada), `delayRsc`, `throttleCpu`, `tapWithFinger`, `measureFeedback`, `watchInp`, `resetInp` e `collectInp`. As interações são guardadas fora da página, por isso as já registadas sobrevivem a um recarregamento. Um passo com INP 0 é uma interação não registada e faz falhar o teste.

`e2e/perf/backend.ts` exporta `pagedBackend`: API paginada simulada, com registo de pedidos, atraso ajustável e troca de utilizador.
