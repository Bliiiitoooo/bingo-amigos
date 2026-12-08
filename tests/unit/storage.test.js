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

test('importar rechaza noches y partidas con estructura incorrecta', () => {
  const good = JSON.parse(exportState(sampleState()));
  const night = good.nights[0];
  const game = night.games[0];
  const variants = [
    { ...good, nights: [null] },
    { ...good, nights: [{ status: 'en_curso' }] },
    { ...good, nights: [{ ...night, status: 'rara' }] },
    { ...good, nights: [{ ...night, games: [{ ...game, cards: { [good.players[0].id]: 5 } }] }] },
    { ...good, nights: [{ ...night, games: [{ ...game, drawn: [91] }] }] },
    { ...good, nights: [{ ...night, games: [{ ...game, bingoWinners: ['desconocido'] }] }] },
    { ...good, nights: [{ ...night, games: [{ ...game, priceCents: -100 }] }] },
    { ...good, nights: [{ ...night, status: 'en_curso' }, { ...night, id: 'otra', status: 'pausada' }] },
  ];
  for (const v of variants) assert.throws(() => importState(JSON.stringify(v)), { message: MSG }, JSON.stringify(v).slice(0, 200));
});

test('cargar datos guardados no válidos guarda una copia de recuperación', () => {
  const storage = fakeStorage();
  storage.setItem(STORAGE_KEY, '{"version":1,"players":[],"nights":[null]}');
  assert.deepEqual(loadState(storage), m.emptyState());
  assert.equal(storage.getItem('bingo-amigos/recuperacion'), '{"version":1,"players":[],"nights":[null]}');
});
