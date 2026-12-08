import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from './helpers.js';

test('se puede instalar: manifest con nombre e iconos', async () => {
  await withApp(async ({ page }) => {
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = await page.evaluate(async (h) => (await fetch(h)).json(), href);
    assert.equal(manifest.name, 'Bingo entre amigos');
    assert.equal(manifest.short_name, 'Bingo');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.lang, 'es');
    const sizes = manifest.icons.map((i) => i.sizes).sort();
    assert.deepEqual(sizes, ['192x192', '512x512']);
    for (const icon of manifest.icons) {
      const status = await page.evaluate(async (src) => (await fetch(src)).status, icon.src);
      assert.equal(status, 200, icon.src);
    }
  });
});

test('funciona sin conexión después de la primera visita', async () => {
  await withApp(async ({ page, context }) => {
    const ready = await page.evaluate(() => Promise.race([
      navigator.serviceWorker.ready.then(() => true),
      new Promise((ok) => setTimeout(() => ok(false), 4000)),
    ]));
    assert.equal(ready, true, 'service worker activo');
    await context.setOffline(true);
    await page.reload();
    await page.getByRole('button', { name: 'Nueva noche', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Jugadores', exact: true }).click();
    await page.getByLabel('Nombre').waitFor();
  });
});
