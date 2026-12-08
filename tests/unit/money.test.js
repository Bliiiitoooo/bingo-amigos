import { test } from 'node:test';
import assert from 'node:assert/strict';
import { r, add, sub, mul, div, neg, eq, ZERO } from '../../src/money.js';

test('r normaliza y simplifica', () => {
  assert.deepEqual(r(245, 2), { n: 245, d: 2 });
  assert.deepEqual(r(10, 4), { n: 5, d: 2 });
  assert.deepEqual(r(3, -6), { n: -1, d: 2 });
  assert.deepEqual(r(0, 7), { n: 0, d: 1 });
  assert.deepEqual(r(7), { n: 7, d: 1 });
});

test('suma y resta exactas', () => {
  assert.deepEqual(add(r(1, 3), r(1, 6)), { n: 1, d: 2 });
  assert.deepEqual(sub(r(1, 2), r(1, 2)), ZERO);
  assert.deepEqual(neg(r(3, 4)), { n: -3, d: 4 });
});

test('producto y división exactos', () => {
  assert.deepEqual(mul(r(350), r(30, 100)), { n: 105, d: 1 });
  assert.deepEqual(div(r(245), r(2)), { n: 245, d: 2 });
});

test('dividir entre cero lanza error', () => {
  assert.throws(() => div(r(1), ZERO));
});

test('eq compara valores', () => {
  assert.equal(eq(r(2, 4), r(1, 2)), true);
  assert.equal(eq(r(1, 3), r(1, 2)), false);
});
