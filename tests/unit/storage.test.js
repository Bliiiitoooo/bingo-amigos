import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../../src/model.js';
import { STORAGE_KEY, loadState, saveState, exportState, importState } from '../../src/storage.js';

function fakeStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) };
}

function sampleState() {
  let { state, id: a } = m.addPlayer(m.emptyState(), 'A');
  const res = m.addPlayer(state, 'B');
  state = m.setPresent(m.openNight(res.state).state, [a, res.id]);
  state = m.startGame(state, { type: 'normal', cards: { [a]: 2, [res.id]: 1 } });
  state = m.drawInGame(state, () => 0);
  return m.awardBingo(state, [a]);
}

const MSG = 'El archivo no es una copia válida de Bingo entre amigos';

test('la clave es bingo-amigos/v1', () => assert.equal(STORAGE_KEY, 'bingo-amigos/v1'));

test('guardar y cargar devuelve el mismo estado', () => {
  const storage = fakeStorage();
  const s = sampleState();
  saveState(s, storage);
  assert.deepEqual(loadState(storage), s);
});

test('sin datos o con datos ilegibles se empieza de cero', () => {
  const storage = fakeStorage();
  assert.deepEqual(loadState(storage), m.emptyState());
  storage.setItem(STORAGE_KEY, '{basura');
  assert.deepEqual(loadState(storage), m.emptyState());
});

test('exportar e importar da el mismo estado', () => {
  const s = sampleState();
  assert.deepEqual(importState(exportState(s)), s);
});

test('importar archivos no válidos lanza el mensaje exacto', () => {
  for (const text of ['hola', '{"version":2,"players":[],"nights":[]}', '{"version":1,"players":[{"id":1}],"nights":[]}', '{"version":1,"players":[]}', 'null']) {
    assert.throws(() => importState(text), { message: MSG }, text);
  }
});
