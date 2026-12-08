import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withApp, button, startSimpleGame, drawBalls, counter, setCards } from './helpers.js';

test('sacar bolas, últimas bolas, tablero y deshacer', async () => {
  await withApp(async ({ page, errors }) => {
    await startSimpleGame(page);
    await drawBalls(page, 3);
    assert.equal(await counter(page).textContent(), 'Bolas: 3/90');
    assert.equal(await page.locator('[data-ball].drawn').count(), 3);
    assert.equal(await page.locator('[data-role="recent"] > *').count(), 3);
    const current = (await page.locator('[data-role="current-ball"]').textContent()).trim();
    assert.equal(await page.locator(`[data-ball="${current}"]`).getAttribute('class'), 'cell drawn');
    await button(page, 'Deshacer').click();
    assert.equal(await counter(page).textContent(), 'Bolas: 2/90');
    assert.equal(await page.locator('[data-ball].drawn').count(), 2);
    assert.deepEqual(errors, []);
  });
});

test('cantar línea y bingo con empate cierra la partida', async () => {
  await withApp(async ({ page }) => {
    await startSimpleGame(page);
    await drawBalls(page, 1);
    await button(page, '¡Línea!').click();
    await page.getByRole('checkbox', { name: 'Ana', exact: true }).check();
    await button(page, 'Confirmar').click();
    assert.equal(await button(page, '¡Línea!').count(), 0);
    await button(page, '¡Bingo!').click();
    await page.getByRole('checkbox', { name: 'Ana', exact: true }).check();
    await page.getByRole('checkbox', { name: 'Luis', exact: true }).check();
    await button(page, 'Confirmar').click();
    await page.waitForURL(/#\/preparar$/);
    const notice = await page.getByRole('status').textContent();
    assert.match(notice, /Ana/);
    assert.match(notice, /Luis/);
  });
});

test('cancelar un canto no cambia nada', async () => {
  await withApp(async ({ page }) => {
    await startSimpleGame(page);
    await drawBalls(page, 2);
    await button(page, '¡Bingo!').click();
    await button(page, 'Cancelar').click();
    assert.equal(await counter(page).textContent(), 'Bolas: 2/90');
    await button(page, 'Sacar bola').click();
    assert.equal(await counter(page).textContent(), 'Bolas: 3/90');
  });
});

test('la supertop no tiene botón de línea', async () => {
  await withApp(async ({ page }) => {
    await startSimpleGame(page, ['Ana', 'Luis'], { type: 'supertop' });
    assert.equal(await button(page, '¡Línea!').count(), 0);
    assert.equal(await button(page, '¡Bingo!').count(), 1);
  });
});

test('modo automático saca una bola cada 5 segundos', async () => {
  await withApp(async ({ page }) => {
    await page.clock.install();
    await page.reload();
    await startSimpleGame(page);
    await button(page, 'Auto').click();
    await page.clock.runFor(15000);
    assert.equal(await counter(page).textContent(), 'Bolas: 3/90');
    await button(page, '¡Bingo!').click();
    await page.clock.runFor(10000);
    assert.equal(await counter(page).textContent(), 'Bolas: 3/90');
  });
});

test('recargar a mitad de partida conserva las bolas', async () => {
  await withApp(async ({ page }) => {
    await startSimpleGame(page);
    await drawBalls(page, 4);
    await page.reload();
    assert.match(page.url(), /#\/bombo$/);
    assert.equal(await page.locator('[data-ball].drawn').count(), 4);
    await page.goto(page.url().replace(/#.*$/, '#/'));
    await button(page, 'Retomar noche').click();
    await page.waitForURL(/#\/bombo$/);
    await counter(page).getByText('Bolas: 4/90').waitFor();
    assert.equal(await page.locator('[data-ball].drawn').count(), 4);
  });
});

test('sin voz en el dispositivo el bombo funciona en silencio', async () => {
  await withApp(async ({ page, errors }) => {
    await startSimpleGame(page);
    await drawBalls(page, 2);
    assert.equal(await counter(page).textContent(), 'Bolas: 2/90');
    assert.deepEqual(errors, []);
  }, { initScript: () => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: undefined, configurable: true }); } });
});

test('bingo sin línea anuncia el bote entero', async () => {
  await withApp(async ({ page }) => {
    await startSimpleGame(page);
    await drawBalls(page, 1);
    await button(page, '¡Bingo!').click();
    await page.getByText('Premio: 2,00 €').waitFor();
    await page.getByRole('checkbox', { name: 'Ana', exact: true }).check();
    await button(page, 'Confirmar').click();
    await page.waitForURL(/#\/preparar$/);
    assert.match(await page.getByRole('status').textContent(), /Ana: 2,00 €/);
  });
});

test('cambiar cartones antes de la primera bola', async () => {
  await withApp(async ({ page }) => {
    await startSimpleGame(page);
    await button(page, 'Cambiar cartones').click();
    await page.waitForURL(/#\/preparar$/);
    await setCards(page, 'Luis', 2);
    await button(page, 'Empezar').click();
    await page.waitForURL(/#\/bombo$/);
    await page.getByText('Línea 1,00 € · Bingo 2,00 €').waitFor();
    await drawBalls(page, 1);
    assert.equal(await button(page, 'Cambiar cartones').count(), 0);
  });
});

async function autoGame(page) {
  await page.clock.install();
  await page.reload();
  await startSimpleGame(page);
  await button(page, 'Auto').click();
  await page.clock.runFor(5000);
  assert.equal(await counter(page).textContent(), 'Bolas: 1/90');
}

test('el automático se reanuda tras cancelar un canto', async () => {
  await withApp(async ({ page }) => {
    await autoGame(page);
    await button(page, '¡Bingo!').click();
    await button(page, 'Cancelar').click();
    await page.clock.runFor(10000);
    assert.equal(await counter(page).textContent(), 'Bolas: 3/90');
  });
});

test('el automático se reanuda tras confirmar la línea', async () => {
  await withApp(async ({ page }) => {
    await autoGame(page);
    await button(page, '¡Línea!').click();
    await page.getByRole('checkbox', { name: 'Ana', exact: true }).check();
    await button(page, 'Confirmar').click();
    await page.clock.runFor(5000);
    assert.equal(await counter(page).textContent(), 'Bolas: 2/90');
  });
});

test('tras el bingo el automático no sigue en la partida siguiente', async () => {
  await withApp(async ({ page }) => {
    await autoGame(page);
    await button(page, '¡Bingo!').click();
    await page.getByRole('checkbox', { name: 'Ana', exact: true }).check();
    await button(page, 'Confirmar').click();
    await page.waitForURL(/#\/preparar$/);
    await button(page, 'Empezar').click();
    await page.waitForURL(/#\/bombo$/);
    await counter(page).waitFor();
    assert.equal(await button(page, 'Auto').getAttribute('aria-pressed'), 'false');
    await page.clock.runFor(10000);
    assert.equal(await counter(page).textContent(), 'Bolas: 0/90');
  });
});

test('si el automático estaba parado, cancelar no lo enciende', async () => {
  await withApp(async ({ page }) => {
    await page.clock.install();
    await page.reload();
    await startSimpleGame(page);
    await drawBalls(page, 1);
    await button(page, '¡Bingo!').click();
    await button(page, 'Cancelar').click();
    await page.clock.runFor(10000);
    assert.equal(await counter(page).textContent(), 'Bolas: 1/90');
  });
});
