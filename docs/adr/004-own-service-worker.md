# ADR 004: service worker próprio, sem dados pessoais

- Status: accepted
- Date: 2027-01-01

## Context
Browsers antigos podem ter o worker do `next-pwa`, que guardava respostas da API. A app precisa de abrir sem rede sem expor dados de uma pessoa a outra.

## Decision
- Worker escrito à mão, servido por `app/sw.js/route.ts`.
- Lista de permitidos: navegações (rede primeiro, página offline se falhar) e `/_next/static/*` (cache primeiro).
- Nunca guarda `/api`, HTML, `_rsc` nem terceiros.
- Atualizar é decisão da pessoa; `PWA_DISABLED=1` desliga. A única exceção é a substituição do worker antigo, que é imediata.

## Alternatives
- `next-pwa`, Workbox ou Serwist: mais dependências e regras por omissão que guardam respostas.
- Dados em disco para ler sem rede: pede outra decisão de privacidade.

## Consequences
- Sem rede, abrir a app mostra só a página offline.
- A regra de privacidade é testada em `e2e/pwa.spec.ts`.
