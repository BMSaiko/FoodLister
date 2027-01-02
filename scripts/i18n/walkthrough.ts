import { chromium, type Browser, type Page } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { EN } from '../../libs/languages';

const BASE = process.env.WALKTHROUGH_BASE ?? 'http://localhost:3000';
const OUT = path.join(process.cwd(), 'proofs', 'i18n-depois');

const PAGES: { name: string; route: string }[] = [
  { name: 'home', route: '/' },
  { name: 'restaurants', route: '/restaurants' },
  { name: 'restaurant-detail', route: '/restaurants/11111111-1111-1111-1111-111111111111' },
  { name: 'restaurant-create', route: '/restaurants/create' },
  { name: 'restaurant-edit', route: '/restaurants/11111111-1111-1111-1111-111111111111/edit' },
  { name: 'lists', route: '/lists' },
  { name: 'list-detail', route: '/lists/aaaaaaaa-0000-0000-0000-000000000001' },
  { name: 'list-create', route: '/lists/create' },
  { name: 'list-edit', route: '/lists/aaaaaaaa-0000-0000-0000-000000000001/edit' },
  { name: 'meals', route: '/meals' },
  { name: 'meal-detail', route: '/meals/bbbbbbbb-0000-0000-0000-000000000001' },
  { name: 'feed', route: '/feed' },
  { name: 'map', route: '/map' },
  { name: 'roulette', route: '/roulette' },
  { name: 'notifications', route: '/notifications' },
  { name: 'pricing', route: '/pricing' },
  { name: 'profile', route: '/users/a052f999-6e10-4f2b-a544-fe808089b761' },
  { name: 'settings', route: '/users/settings' },
  { name: 'settings-notifications', route: '/users/settings/notifications' },
  { name: 'signin', route: '/auth/signin' },
  { name: 'signup', route: '/auth/signup' },
  { name: 'novidades', route: '/novidades' },
];

const VIEWPORTS: Record<string, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

const MODALS: { name: string; pattern: RegExp }[] = [
  { name: 'modal-review', pattern: /avalia|review/i },
  { name: 'modal-schedule-meal', pattern: /agendar|schedule/i },
];

const PT_TOKENS = [
  'carregar', 'definições', 'novidades', 'pesquisar', 'refeição', 'avaliaç', 'notificaç',
  'utilizador', 'palavra-passe', 'registar', 'entrar', 'guardar', 'cancelar', 'enviar',
  'perfil', 'restaurante', 'roleta', 'preços', 'pesquisa', 'conta', 'mapa', 'lista',
  'está', 'estão', 'não',
];

type SummaryEntry = { lang: string; page: string; route?: string; status: string; notes: string[] };
type ActResult = { notes: string[]; status?: string };

const EN_VALUES = new Set<string>();
for (const [pt, en] of Object.entries(EN)) {
  if (en !== pt) EN_VALUES.add(en);
}

export function violations(lang: string, text: string): string[] {
  const notes: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (lang === 'en') {
      if (Object.prototype.hasOwnProperty.call(EN, line) && EN[line] !== line) notes.push(`pt-key-visible: ${line}`);
      const lower = line.toLowerCase();
      for (const token of PT_TOKENS) {
        if (lower.includes(token)) {
          notes.push(`pt-token: ${line}`);
          break;
        }
      }
    } else {
      const identicalKey = Object.prototype.hasOwnProperty.call(EN, line) && EN[line] === line;
      if (EN_VALUES.has(line) && !identicalKey) notes.push(`en-value-visible: ${line}`);
    }
  }
  return notes;
}

async function shoot(
  browser: Browser,
  lang: string,
  vpName: string,
  name: string,
  route: string | undefined,
  act: (page: Page) => Promise<ActResult>,
): Promise<SummaryEntry> {
  const context = await browser.newContext({ viewport: VIEWPORTS[vpName] });
  await context.addInitScript((l: string) => localStorage.setItem('foodlister_lang', l), lang);
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource|net::ERR_|Failed to fetch|fetch failed/i.test(msg.text())) {
      consoleErrors.push(`console-error: ${msg.text()}`);
    }
  });
  try {
    const { notes, status } = await act(page);
    for (const err of consoleErrors) notes.push(err);
    await page.screenshot({ path: path.join(OUT, lang, `${vpName}-${name}.png`) });
    const final = status ?? (notes.length ? 'ok-with-notes' : 'ok');
    return { lang, page: name, route, status: final, notes };
  } catch (err) {
    return { lang, page: name, route, status: 'error', notes: [String(err)] };
  } finally {
    await context.close();
  }
}

async function main() {
  mkdirSync(path.join(OUT, 'en'), { recursive: true });
  mkdirSync(path.join(OUT, 'pt'), { recursive: true });
  const browser = await chromium.launch();
  const summary: SummaryEntry[] = [];
  for (const lang of ['en', 'pt']) {
    for (const vpName of Object.keys(VIEWPORTS)) {
      for (const { name, route } of PAGES) {
        summary.push(
          await shoot(browser, lang, vpName, name, route, async (page) => {
            await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
            await page.waitForTimeout(2000);
            const text = await page.evaluate(() => document.body.innerText);
            return { notes: violations(lang, text) };
          }),
        );
      }
      if (vpName === 'desktop') {
        for (const { name, pattern } of MODALS) {
          summary.push(
            await shoot(browser, lang, vpName, name, undefined, async (page) => {
              await page.goto(BASE + '/restaurants/11111111-1111-1111-1111-111111111111', {
                waitUntil: 'domcontentloaded',
                timeout: 30000,
              });
              await page.waitForTimeout(2000);
              const button = page.getByRole('button', { name: pattern }).first();
              if (!(await button.count())) return { notes: [], status: 'button-not-found' };
              await button.click();
              await page.waitForTimeout(800);
              const text = await page.evaluate(() => document.body.innerText);
              return { notes: violations(lang, text) };
            }),
          );
        }
      }
    }
  }
  await browser.close();
  writeFileSync(path.join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  const flagged = summary.filter((s) => s.notes.length);
  console.log(`walkthrough: ${summary.length} entries, ${flagged.length} flagged`);
  for (const s of flagged) console.log(s.lang, s.page, s.status, s.notes.slice(0, 4).join(' | '));
}

if (require.main === module) {
  main();
}