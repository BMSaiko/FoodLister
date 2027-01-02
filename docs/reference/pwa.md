# PWA e rede fraca

A app é instalável e abre sempre num ecrã da casa. O service worker não guarda dados pessoais.

## O que o service worker guarda

| Cache | Conteúdo |
|---|---|
| `foodlister-offline-<build>` | `/offline.html`, `/offline.css`, `/offline.js`, `/offline-tovi.svg` |
| `foodlister-static-<build>` | `/_next/static/*` (build atual e anterior, até 150 entradas) |

Nunca guarda `/api`, HTML de páginas, `_rsc`, imagens otimizadas, Supabase ou Cloudinary. A regra está em `libs/pwa/classify.ts`.

## Comportamento

| Situação | O que acontece |
|---|---|
| Abrir sem rede | Página offline (PT/EN); volta sozinha ao URL pedido |
| Rede cai com a app aberta | Aviso no topo; os ecrãs já vistos continuam em memória |
| Pedido com mais de 5 s | «Ligação lenta» |
| Tocar num destino sem rede | O ecrã mantém-se, com aviso |
| Sair sem rede | A app diz que é preciso ligação |

## Reenvio automático

Só ações que se podem repetir: gosto, seguir, adicionar e retirar de lista, responder a refeição, marcar notificação como lida, preferências de notificações.

A fila vive em `sessionStorage`, por utilizador; fechar o separador perde-a. Ações com mais de 1 hora não seguem sozinhas. Detalhe em [mutations.md](mutations.md).

## Atualizar

Cada deploy muda o id do build (`VERCEL_GIT_COMMIT_SHA`). A app mostra «Nova versão disponível» e só recarrega quando a pessoa toca em «Atualizar».

## Desligar

1. Definir `PWA_DISABLED=1` no servidor.
2. Fazer novo deploy.

O `/sw.js` passa a apagar as caches e a desregistar-se. O URL nunca pode passar a 404.

## Testar

Fazer `npm run build` e depois `npx playwright test -c playwright.pwa.config.ts`.
