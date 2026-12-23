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

## Reutilizar

`e2e/perf/interaction.ts` exporta `mockBackend`, `signIn` (sessão simulada), `delayRsc`, `throttleCpu`, `tapWithFinger`, `measureFeedback`, `watchInp`, `resetInp` e `collectInp`. As interações são guardadas fora da página, por isso as já registadas sobrevivem a um recarregamento. Um passo com INP 0 é uma interação não registada e faz falhar o teste.
