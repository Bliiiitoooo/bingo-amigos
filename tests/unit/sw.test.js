import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);

async function listFiles(dir) {
  const out = [];
  for (const entry of await readdir(new URL(dir, root), { withFileTypes: true })) {
    const path = `${dir}${entry.name}`;
    if (entry.isDirectory()) out.push(...await listFiles(`${path}/`));
    else out.push(path);
  }
  return out;
}

test('el service worker precarga todos los archivos de la app', async () => {
  const sw = await readFile(new URL('sw.js', root), 'utf8');
  const list = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
  const needed = [
    'index.html', 'styles.css', 'manifest.webmanifest',
    ...await listFiles('src/'), ...await listFiles('assets/'),
    ...(await listFiles('icons/')).filter((f) => f.endsWith('.png')),
  ];
  for (const file of needed) assert.ok(list.includes(file), `falta ${file} en sw.js`);
  assert.ok(list.includes('./'));
});
