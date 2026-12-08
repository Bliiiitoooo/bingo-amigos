import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALLS, drawBall, secureRandom } from '../../src/drum.js';

test('hay 90 bolas', () => assert.equal(BALLS, 90));

test('drawBall usa el azar sobre las bolas que quedan', () => {
  assert.equal(drawBall([], () => 0), 1);
  assert.equal(drawBall([], () => 0.9999), 90);
  assert.equal(drawBall([1, 2], () => 0), 3);
});

test('si solo queda una bola, sale esa', () => {
  const drawn = Array.from({ length: 89 }, (_, i) => i + 1);
  assert.equal(drawBall(drawn), 90);
});

test('90 extracciones sin repetir y luego null', () => {
  const drawn = [];
  for (let i = 0; i < 90; i++) drawn.push(drawBall(drawn, secureRandom));
  assert.deepEqual([...drawn].sort((a, b) => a - b), Array.from({ length: 90 }, (_, i) => i + 1));
  assert.equal(drawBall(drawn), null);
});

test('secureRandom está en [0, 1)', () => {
  for (let i = 0; i < 1000; i++) {
    const x = secureRandom();
    assert.ok(x >= 0 && x < 1);
  }
});
