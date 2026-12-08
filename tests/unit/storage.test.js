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

import { nightBalances } from '../../src/accounting.js';

function legacy(state) {
  const s = structuredClone(state);
  for (const n of s.nights) { delete n.lineBp; for (const g of n.games) delete g.lineBp; }
  return s;
}

test('datos de la versión anterior cargan e importan sin cambiar los saldos', () => {
  const old = legacy(sampleState());
  const before = nightBalances(old.nights[0]);
  const storage = fakeStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify(old));
  const loaded = loadState(storage);
  assert.deepEqual(loaded, old);
  assert.deepEqual(nightBalances(importState(JSON.stringify(old)).nights[0]), before);
});

test('los campos nuevos hacen ida y vuelta', () => {
  const s = sampleState();
  s.players[1].hidden = true;
  s.nights[0].paid = ['x>y:100'];
  assert.equal(s.nights[0].lineBp, 2667);
  assert.deepEqual(importState(exportState(s)), s);
});

test('importar rechaza campos nuevos con tipo incorrecto', () => {
  const good = JSON.parse(exportState(sampleState()));
  const bad1 = structuredClone(good); bad1.players[0].hidden = 'sí';
  const bad2 = structuredClone(good); bad2.nights[0].lineBp = 20000;
  const bad3 = structuredClone(good); bad3.nights[0].paid = [1];
  const bad4 = structuredClone(good); bad4.nights[0].games[0].lineBp = 1.5;
  for (const b of [bad1, bad2, bad3, bad4]) assert.throws(() => importState(JSON.stringify(b)), { message: MSG });
});
