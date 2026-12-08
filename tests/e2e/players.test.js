import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withApp, button, addPlayers, newNight, drawBalls } from './helpers.js';

const row = (page, name) => page.locator(`li[data-player="${name}"]`);

test('renombrar y borrar jugadores', async () => {
  await withApp(async ({ page }) => {
    page.on('dialog', (d) => d.accept());
    await addPlayers(page, ['Ana', 'Luis', 'Pepe']);
    await button(page, 'Jugadores').click();

    await row(page, 'Ana').getByRole('button', { name: 'Renombrar' }).click();
    await page.getByLabel('Nuevo nombre de Ana').fill('Anabel');
    await button(page, 'Guardar').click();
    await row(page, 'Anabel').waitFor();

    await row(page, 'Anabel').getByRole('button', { name: 'Renombrar' }).click();
    await page.getByLabel('Nuevo nombre de Anabel').fill('luis');
    await button(page, 'Guardar').click();
    await page.getByRole('alert').getByText('Ya existe un jugador con ese nombre').waitFor();

    await row(page, 'Pepe').getByRole('button', { name: 'Borrar' }).click();
    await row(page, 'Pepe').waitFor({ state: 'detached' });
    assert.equal(await row(page, 'Luis').count(), 1);
  });
});

test('quien ya ha jugado se oculta en vez de borrarse', async () => {
  await withApp(async ({ page }) => {
    await newNight(page, ['Ana', 'Luis']);
    await button(page, 'Empezar').click();
    await drawBalls(page, 1);
    await button(page, '¡Bingo!').click();
    await page.getByRole('checkbox', { name: 'Ana', exact: true }).check();
    await button(page, 'Confirmar').click();
    await page.waitForURL(/#\/preparar$/);

    await page.goto(page.url().replace(/#.*$/, '#/jugadores'));
    await row(page, 'Ana').waitFor();
    assert.equal(await row(page, 'Ana').getByRole('button', { name: 'Borrar' }).count(), 0);
    await row(page, 'Ana').getByRole('button', { name: 'Ocultar' }).click();
    await page.getByRole('heading', { name: 'Ocultos' }).waitFor();
    await row(page, 'Ana').getByRole('button', { name: 'Mostrar' }).waitFor();

    await page.goto(page.url().replace(/#.*$/, '#/preparar'));
    await page.getByRole('checkbox', { name: 'Luis', exact: true }).waitFor();
    assert.equal(await page.getByRole('checkbox', { name: 'Ana', exact: true }).count(), 0);

    await page.goto(page.url().replace(/#.*$/, '#/jugadores'));
    await row(page, 'Ana').getByRole('button', { name: 'Mostrar' }).click();
    await row(page, 'Ana').getByRole('button', { name: 'Ocultar' }).waitFor();
  });
});

test('ocultar a mitad de partida: no se le cobra en la siguiente', async () => {
  await withApp(async ({ page }) => {
    await newNight(page, ['Ana', 'Luis']);
    await page.getByRole('group', { name: 'Cartones de Luis' }).getByRole('radio', { name: '2', exact: true }).check();
    await button(page, 'Empezar').click();
    await drawBalls(page, 1);
    await page.goto(page.url().replace(/#.*$/, '#/jugadores'));
    await row(page, 'Luis').getByRole('button', { name: 'Ocultar' }).click();
    await page.getByRole('heading', { name: 'Ocultos' }).waitFor();
    await page.goto(page.url().replace(/#.*$/, '#/bombo'));
    await button(page, '¡Bingo!').click();
    await page.getByRole('checkbox', { name: 'Ana', exact: true }).check();
    await button(page, 'Confirmar').click();
    await page.waitForURL(/#\/preparar$/);
    await page.locator('[data-role="summary"]').getByText('Bote: 1,00 €').waitFor();
    assert.equal(await page.getByRole('checkbox', { name: 'Luis', exact: true }).count(), 0);
  });
});
