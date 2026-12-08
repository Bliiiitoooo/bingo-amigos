import { createRequire } from 'node:module';
import { startServer } from '../../scripts/serve.js';

const { chromium } = createRequire(import.meta.url)('playwright');

// Arranca servidor y navegador, abre la app y lo cierra todo al terminar.
export async function withApp(fn, { initScript } = {}) {
  const server = await startServer(0);
  const browser = await chromium.launch();
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e));
  if (initScript) await page.addInitScript(initScript);
  try {
    await page.goto(server.url);
    await fn({ page, context, url: server.url, errors });
  } finally {
    await browser.close();
    await server.close();
  }
}

export const button = (page, name) => page.getByRole('button', { name, exact: true });

// Crea jugadores desde la pantalla Jugadores y vuelve al inicio.
export async function addPlayers(page, names) {
  await button(page, 'Jugadores').click();
  for (const name of names) {
    await page.getByLabel('Nombre').fill(name);
    await button(page, 'Añadir jugador').click();
    await page.getByRole('listitem').filter({ hasText: name }).waitFor();
  }
  await button(page, 'Volver').click();
}

// Elige cuántos cartones lleva un jugador en Preparar partida.
export async function setCards(page, name, n) {
  await page.getByRole('group', { name: `Cartones de ${name}` }).getByRole('radio', { name: String(n), exact: true }).check();
}

// Nueva noche con los jugadores dados, todos presentes.
export async function newNight(page, names, { priceEuros } = {}) {
  await addPlayers(page, names);
  await button(page, 'Nueva noche').click();
  for (const name of names) await page.getByRole('checkbox', { name, exact: true }).check();
  if (priceEuros !== undefined) await page.getByLabel('Precio del cartón (€)').fill(String(priceEuros));
}
