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

## Reutilizar

`e2e/perf/interaction.ts` exporta `mockBackend`, `delayRsc`, `throttleCpu`, `measureFeedback`, `watchInp`, `resetInp` e `collectInp`. As interações são guardadas fora da página, por isso as já registadas sobrevivem a um recarregamento. Um passo com INP 0 é uma interação não registada e faz falhar o teste.
