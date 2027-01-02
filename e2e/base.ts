import { test as base, expect } from '@playwright/test';

/**
 * `test` com o aviso «Há novidades» desligado: quando a BD tem releases, o cartão
 * pode aparecer e interceptar cliques. Só e2e/novidades.spec.ts usa o `test` cru.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route('**/rest/v1/release_notes*', (route) => route.fulfill({ status: 406, json: {} }));
    await use(context);
  },
});

export function credentials(prefix: 'E2E' | 'E2E_ADMIN') {
  const email = process.env[`${prefix}_EMAIL`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (process.env.CI && (!email || !password)) {
    throw new Error(`${prefix}_EMAIL and ${prefix}_PASSWORD are required in CI`);
  }
  return { email, password };
}

export { expect };
