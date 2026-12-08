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
const debt = (page, player, text) => page.locator(`[data-player="${player}"] [data-role="debt"]`).filter({ hasText: text });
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
    assert.equal(await netOf(page, 'Ana'), '+1,75 €');
    assert.equal(await netOf(page, 'Luis'), '-1,00 €');
    assert.equal(await netOf(page, 'Marta'), '-0,75 €');
    // En Saldo se ven los pagos, pero no se pueden marcar.
    await debt(page, 'Ana', 'Recibe de Luis').waitFor();
    assert.equal(await button(page, 'Marcar pagado').count(), 0);

    await button(page, 'Finalizar').click();
    await page.waitForURL(/#\/liquidacion\/.+$/);
    await debt(page, 'Ana', 'Recibe de Luis').waitFor();
    assert.match(await debt(page, 'Ana', 'Recibe de Luis').textContent(), /1,00 €/);
    assert.match(await debt(page, 'Ana', 'Recibe de Marta').textContent(), /0,75 €/);
    assert.match(await debt(page, 'Luis', 'Paga a Ana').textContent(), /1,00 €/);
    assert.equal(await page.locator('[data-player="Ana"] [data-role="debt"]').count(), 2);

    // Marcar pagado se refleja en las dos tarjetas y sobrevive a recargar.
    await debt(page, 'Ana', 'Recibe de Luis').getByRole('button', { name: 'Marcar pagado' }).click();
    await debt(page, 'Luis', 'Paga a Ana').getByRole('button', { name: '✓ Pagado' }).waitFor();
    await page.reload();
    await debt(page, 'Ana', 'Recibe de Luis').getByRole('button', { name: '✓ Pagado' }).waitFor();
    assert.equal(await debt(page, 'Ana', 'Recibe de Marta').getByRole('button', { name: 'Marcar pagado' }).count(), 1);

    await button(page, 'Volver').click();
    await button(page, 'Historial').click();
    await page.locator('[data-role="night"]').first().waitFor();
    assert.equal(await page.locator('[data-role="night"]').count(), 1);
    await page.locator('[data-role="night"]').first().click();
    await page.waitForURL(/#\/liquidacion\/.+$/);
    await debt(page, 'Luis', 'Paga a Ana').getByRole('button', { name: '✓ Pagado' }).waitFor();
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
    assert.equal(await page.locator('[data-role="debt"]').count(), 0);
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
    await debt(page, 'Luis', 'Paga a Ana').getByRole('button', { name: 'Marcar pagado' }).click();
    await debt(page, 'Luis', 'Paga a Ana').getByRole('button', { name: '✓ Pagado' }).waitFor();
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
    await page.locator('[data-role="night"]').first().click();
    await debt(page, 'Luis', 'Paga a Ana').getByRole('button', { name: '✓ Pagado' }).waitFor();
  });
});
