import { test } from 'node:test';
import assert from 'node:assert/strict';
import { r } from '../../src/money.js';
import { roundToCents, settle } from '../../src/settlement.js';

const sum = (o) => Object.values(o).reduce((s, x) => s + x, 0);

test('roundToCents: el céntimo sobrante va al de mayor resto y, en empate, por orden', () => {
  assert.deepEqual(roundToCents({ a: r(245, 2), b: r(245, 2), c: r(-245) }), { a: 123, b: 122, c: -245 });
});

test('roundToCents: en empate de resto gana el que cobra', () => {
  // Ana +172,5 y Marta −77,5 tienen el mismo resto (0,5): el céntimo va a Ana.
  assert.deepEqual(roundToCents({ marta: r(-155, 2), luis: r(-95), ana: r(345, 2) }), { marta: -78, luis: -95, ana: 173 });
});

test('roundToCents: tercios suman cero y quedan a menos de un céntimo', () => {
  const out = roundToCents({ a: r(1, 3), b: r(1, 3), c: r(-2, 3) });
  assert.equal(sum(out), 0);
  assert.ok(Math.abs(out.a - 1 / 3) < 1);
  assert.ok(Math.abs(out.b - 1 / 3) < 1);
  assert.ok(Math.abs(out.c + 2 / 3) < 1);
});

test('settle: ejemplo Ana, Luis y Marta', () => {
  const t = settle({ ana: 450, luis: -200, marta: -250 });
  assert.equal(t.length, 2);
  assert.deepEqual(new Set(t.map(JSON.stringify)), new Set([
    JSON.stringify({ from: 'marta', to: 'ana', cents: 250 }),
    JSON.stringify({ from: 'luis', to: 'ana', cents: 200 }),
  ]));
});

test('settle: cuatro jugadores cuadran con tres pagos', () => {
  const bal = { a: 500, b: -100, c: -300, d: -100 };
  const t = settle(bal);
  assert.equal(t.length, 3);
  const after = { ...bal };
  for (const { from, to, cents } of t) { after[from] += cents; after[to] -= cents; }
  assert.deepEqual(after, { a: 0, b: 0, c: 0, d: 0 });
});

test('settle: sin saldos no hay pagos', () => {
  assert.deepEqual(settle({ a: 0, b: 0 }), []);
});

import { transferKey } from '../../src/settlement.js';

test('settle: mínimo exacto con los datos de la primera noche (12 pagos)', () => {
  const bal = {
    cristobal: 780, pablo: 290, vanesa: 290, natalia: 10, josefa: 10, alan: 10, juancarlos: 10,
    david: -200, cristina: -200, carlos: -200, olga: -200, martina: -200, pol: -200, carla: -200,
  };
  const t = settle(bal);
  assert.equal(t.length, 12);
  const after = { ...bal };
  for (const { from, to, cents } of t) { assert.ok(cents > 0); after[from] += cents; after[to] -= cents; }
  assert.ok(Object.values(after).every((v) => v === 0));
});

test('settle: con más de 20 jugadores cuadra y es rápido', () => {
  const bal = {};
  for (let i = 0; i < 11; i++) { bal[`c${i}`] = 100; bal[`d${i}`] = -100; }
  const t0 = Date.now();
  const t = settle(bal);
  assert.ok(Date.now() - t0 < 1000);
  const after = { ...bal };
  for (const { from, to, cents } of t) { after[from] += cents; after[to] -= cents; }
  assert.ok(Object.values(after).every((v) => v === 0));
});

test('transferKey', () => assert.equal(transferKey({ from: 'a', to: 'b', cents: 250 }), 'a>b:250'));
