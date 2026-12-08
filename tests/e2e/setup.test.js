import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withApp, button, newNight, setCards } from './helpers.js';

test('preparar partida muestra bote y reparto en vivo', async () => {
  await withApp(async ({ page, errors }) => {
    await newNight(page, ['Ana', 'Luis', 'Marta'], { priceEuros: '0.50' });
    await setCards(page, 'Ana', 3);
    await setCards(page, 'Luis', 2);
    await setCards(page, 'Marta', 2);
    const summary = page.locator('[data-role="summary"]');
    await assert.doesNotReject(summary.getByText('Bote: 3,50 €').waitFor({ timeout: 2000 }));
    await summary.getByText('Línea 1,00 € · Bingo 2,50 €').waitFor({ timeout: 2000 });
    await page.getByLabel('Línea (%)').fill('50');
    await summary.getByText('Línea 2,00 € · Bingo 1,50 €').waitFor({ timeout: 2000 });

    await page.getByRole('radio', { name: 'Supertop' }).check();
    await page.getByLabel('Multiplicador supertop').fill('2');
    await summary.getByText('Cartón: 1,00 €').waitFor({ timeout: 2000 });
    await summary.getByText('Bote: 7,00 €').waitFor({ timeout: 2000 });
    await summary.getByText('Bingo 7,00 €').waitFor({ timeout: 2000 });
    assert.equal(await summary.getByText(/Línea/).count(), 0);

    await button(page, 'Empezar').click();
    await page.waitForURL(/#\/bombo$/);
    assert.deepEqual(errors, []);
  });
});

test('Nueva noche se desactiva si ya hay una abierta y aparece Retomar noche', async () => {
  await withApp(async ({ page }) => {
    await newNight(page, ['Ana']);
    await page.goto(page.url().replace(/#.*$/, '#/'));
    assert.equal(await button(page, 'Nueva noche').isDisabled(), true);
    await button(page, 'Retomar noche').click();
    await page.waitForURL(/#\/preparar$/);
  });
});

test('añadir un jugador repetido muestra el aviso', async () => {
  await withApp(async ({ page }) => {
    await button(page, 'Jugadores').click();
    await page.getByLabel('Nombre').fill('Ana');
    await button(page, 'Añadir jugador').click();
    await page.getByLabel('Nombre').fill('ana');
    await button(page, 'Añadir jugador').click();
    await page.getByRole('alert').getByText('Ya existe un jugador con ese nombre').waitFor({ timeout: 2000 });
  });
});

test('15 cartones a 0,50 €: línea 2,00 € y bingo 5,50 €', async () => {
  await withApp(async ({ page }) => {
    const names = ['Ana', 'Luis', 'Marta', 'Pol', 'Carla'];
    await newNight(page, names, { priceEuros: '0.50' });
    for (const n of names) await setCards(page, n, 3);
    const summary = page.locator('[data-role="summary"]');
    await summary.getByText('Bote: 7,50 €').waitFor();
    await summary.getByText('Línea 2,00 € · Bingo 5,50 €').waitFor();
    assert.equal(await page.getByLabel('Línea (%)').inputValue(), '26.67');
  });
});
