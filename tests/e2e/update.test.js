import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

// Servidor que imita GitHub Pages (caché HTTP de 10 minutos) y puede servir
// una versión "antigua" de la app: otra caché y una pantalla de jugadores distinta.
function pagesServer({ oldSw = null } = {}) {
  let old = true;
  const server = http.createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    try {
      let body = await readFile(join(ROOT, path));
      if (old && path === '/sw.js') {
        body = oldSw ? await readFile(oldSw) : body;
        body = Buffer.from(String(body).replace(/const CACHE = '[^']+'/, "const CACHE = 'bingo-antigua'"));
      }
      if (old && path === '/src/ui/players.js') body = Buffer.from(String(body).replaceAll('Renombrar', 'VersionAntigua'));
      res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({
    url: `http://127.0.0.1:${server.address().port}/`,
    publishNew: () => { old = false; },
    close: () => new Promise((done) => server.close(done)),
  })));
}

// Abre la app con la versión antigua, publica la nueva y devuelve en qué
// apertura (1, 2, …) aparece la pantalla nueva de jugadores, o null.
async function opensUntilUpdated(oldSw, maxOpens) {
  const server = await pagesServer({ oldSw });
  const profile = await mkdtemp(join(tmpdir(), 'bingo-perfil-'));
  const ctx = await chromium.launchPersistentContext(profile);
  try {
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    await page.goto(`${server.url}#/jugadores`);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload(); // ya controlada por el service worker, como una app instalada
    await page.getByLabel('Nombre').fill('Ana');
    await page.getByRole('button', { name: 'Añadir jugador' }).click();
    await page.getByRole('button', { name: 'VersionAntigua' }).waitFor();

    server.publishNew();
    // Cada apertura es una página nueva, como al cerrar y volver a abrir la app.
    let current = page;
    for (let open = 1; open <= maxOpens; open++) {
      await current.close();
      current = await ctx.newPage();
      current.setDefaultTimeout(5000);
      await current.goto(`${server.url}#/jugadores`);
      await current.locator('li[data-player="Ana"]').waitFor(); // los datos se conservan
      if (await current.getByRole('button', { name: 'Renombrar' }).count() > 0) return open;
      await current.waitForTimeout(1500);
    }
    return null;
  } finally {
    await ctx.close();
    await server.close();
    await rm(profile, { recursive: true, force: true });
  }
}

test('desde la versión publicada (v2), la app instalada se actualiza en pocas aperturas', async () => {
  const open = await opensUntilUpdated(join(ROOT, 'tests/e2e/fixtures/sw-v2-publicado.js'), 5);
  assert.ok(open !== null && open <= 3, `apertura con la versión nueva: ${open}`);
});

test('con el service worker nuevo, una versión publicada se ve en la primera apertura', async () => {
  const open = await opensUntilUpdated(null, 5);
  assert.equal(open, 1);
});
