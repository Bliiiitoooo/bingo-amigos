import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withApp, button, newNight, setCards, drawBalls } from './helpers.js';

async function claim(page, kind, names) {
  await button(page, kind).click();
  for (const name of names) await page.getByRole('checkbox', { name, exact: true }).check();
  await button(page, 'Confirmar').click();
}

const netOf = (page, name) => page.locator(`[data-player="${name}"] [data-role="net"]`).textContent();
const home = (page) => page.goto(page.url().replace(/#.*$/, '#/'));

async function playFullNight(page) {
  page.on('dialog', (d) => d.accept());
  await newNight(page, ['Ana', 'Luis', 'Marta'], { priceEuros: '0.50' });
  await setCards(page, 'Ana', 3);
  await setCards(page, 'Luis', 2);
  await setCards(page, 'Marta', 2);
  await button(page, 'Empezar').click();
  await drawBalls(page, 1);
  await claim(page, '¡Línea!', ['Luis']);
  await claim(page, '¡Bingo!', ['Ana', 'Marta']);
  await page.waitForURL(/#\/preparar$/);

  await page.getByRole('radio', { name: 'Supertop' }).check();
  for (const name of ['Ana', 'Luis', 'Marta']) await setCards(page, name, 1);
  await button(page, 'Empezar').click();
  await drawBalls(page, 1);
  await claim(page, '¡Bingo!', ['Ana']);
  await page.waitForURL(/#\/preparar$/);
}

test('una noche completa: saldos exactos, liquidación e historial', async () => {
  await withApp(async ({ page, errors }) => {
    await playFullNight(page);
    await button(page, 'Saldo').click();
    await page.waitForURL(/#\/saldo$/);
    assert.equal(await netOf(page, 'Ana'), '+1,73 €');
    assert.equal(await netOf(page, 'Luis'), '-0,95 €');
    assert.equal(await netOf(page, 'Marta'), '-0,78 €');
    // Ha ganado − Ha puesto = Saldo en cada fila.
    assert.equal(await page.locator('[data-player="Marta"] [data-role="won"]').textContent(), '1,22 €');
    assert.equal(await page.locator('[data-player="Ana"] [data-role="won"]').textContent(), '4,23 €');

    await button(page, 'Finalizar').click();
    await page.waitForURL(/#\/liquidacion\/.+$/);
    await page.locator('[data-role="transfer"]').first().waitFor();
    const transfers = await page.locator('[data-role="transfer"]').allTextContents();
    assert.deepEqual(transfers.sort(), ['Luis paga 0,95 € a Ana', 'Marta paga 0,78 € a Ana']);

    await button(page, 'Volver').click();
    await button(page, 'Historial').click();
    await page.locator('[data-role="night"]').first().waitFor();
    assert.equal(await page.locator('[data-role="night"]').count(), 1);
    await page.locator('[data-role="night"]').first().click();
    await page.waitForURL(/#\/liquidacion\/.+$/);
    await page.locator('[data-role="transfer"]').first().waitFor();
    assert.equal(await page.locator('[data-role="transfer"]').count(), 2);
    assert.deepEqual(errors, []);
  });
});

test('finalizar con una partida a medias pide anularla', async () => {
  await withApp(async ({ page }) => {
    page.on('dialog', (d) => d.accept());
    await newNight(page, ['Ana', 'Luis']);
    await button(page, 'Empezar').click();
    await drawBalls(page, 2);
    await button(page, 'Saldo').click();
    await button(page, 'Finalizar').click();
    await page.waitForURL(/#\/liquidacion\/.+$/);
    await page.getByText('Nadie debe nada.').waitFor();
    assert.equal(await page.locator('[data-role="transfer"]').count(), 0);
  });
});

test('anular una partida deja los saldos a cero', async () => {
  await withApp(async ({ page }) => {
    page.on('dialog', (d) => d.accept());
    await newNight(page, ['Ana', 'Luis']);
    await button(page, 'Empezar').click();
    await drawBalls(page, 1);
    await claim(page, '¡Bingo!', ['Ana']);
    await page.waitForURL(/#\/preparar$/);
    await button(page, 'Saldo').click();
    assert.equal(await netOf(page, 'Ana'), '+1,00 €');
    await button(page, 'Anular partida').click();
    await page.locator('[data-player="Ana"] [data-role="net"]').getByText('0,00 €').waitFor();
    assert.equal(await netOf(page, 'Luis'), '0,00 €');
  });
});

test('copia de seguridad: rechaza archivos no válidos y restaura la exportada', async () => {
  await withApp(async ({ page }) => {
    await playFullNight(page);
    await button(page, 'Saldo').click();
    await button(page, 'Finalizar').click();
    await page.waitForURL(/#\/liquidacion\/.+$/);
    await home(page);
    await button(page, 'Copia de seguridad').click();

    await page.locator('input[type="file"]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('hola') });
    await page.getByRole('alert').getByText('El archivo no es una copia válida de Bingo entre amigos').waitFor();
    await page.locator('input[type="file"]').setInputFiles({ name: 'y.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1,"players":[],"nights":[null]}') });
    await page.getByRole('alert').getByText('El archivo no es una copia válida de Bingo entre amigos').waitFor();
    await home(page);
    await button(page, 'Historial').click();
    await page.locator('[data-role="night"]').first().waitFor();
    await home(page);
    await button(page, 'Copia de seguridad').click();

    const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Exportar copia').click()]);
    assert.match(download.suggestedFilename(), /^bingo-amigos-\d{4}-\d{2}-\d{2}\.json$/);
    const text = await readFile(await download.path(), 'utf8');

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('[data-screen="copia"]').waitFor();
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    await page.locator('input[type="file"]').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.getByRole('status').getByText('Copia importada').waitFor();

    await home(page);
    await button(page, 'Historial').click();
    await page.locator('[data-role="night"]').first().waitFor();
    assert.equal(await page.locator('[data-role="night"]').count(), 1);
  });
});
