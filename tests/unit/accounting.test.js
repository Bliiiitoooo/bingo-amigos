import { test } from 'node:test';
import assert from 'node:assert/strict';
import { r, ZERO, add, eq } from '../../src/money.js';
import { gamePotCents, gamePrizes, gameDeltas, nightBalances } from '../../src/accounting.js';

function game(over = {}) {
  return {
    id: 'g', type: 'normal', priceCents: 50, cards: {}, drawn: [1, 2, 3],
    lineWinners: null, lineAtBall: null, bingoWinners: null, status: 'cerrada', ...over,
  };
}

const sevenCards = { ana: 3, luis: 2, marta: 2 };

test('bote = cartones × precio', () => {
  assert.equal(gamePotCents(game({ cards: sevenCards })), 350);
});

test('normal: 30 % línea y 70 % bingo', () => {
  const p = gamePrizes(game({ cards: sevenCards, lineWinners: ['luis'], bingoWinners: ['ana'] }));
  assert.deepEqual(p.line, r(105));
  assert.deepEqual(p.bingo, r(245));
});

test('empate en el bingo reparte a partes iguales', () => {
  const d = gameDeltas(game({ cards: sevenCards, lineWinners: ['luis'], bingoWinners: ['ana', 'marta'] }));
  assert.deepEqual(d.ana.won, r(245, 2));
  assert.deepEqual(d.marta.won, r(245, 2));
  assert.deepEqual(d.luis.won, r(105));
  assert.deepEqual(d.ana.paid, r(150));
});

test('supertop: sin línea y todo al bingo', () => {
  const p = gamePrizes(game({ type: 'supertop', priceCents: 200, cards: { a: 1, b: 1, c: 1 }, bingoWinners: ['a'] }));
  assert.deepEqual(p.line, ZERO);
  assert.deepEqual(p.bingo, r(600));
});

test('normal cerrada sin línea: la línea se suma al bingo', () => {
  const g = game({ priceCents: 100, cards: { a: 5, b: 5 }, bingoWinners: ['a'] });
  assert.deepEqual(gamePrizes(g).bingo, r(1000));
  assert.deepEqual(gameDeltas(g).a.won, r(1000));
});

test('el mismo jugador gana línea y bingo y se lleva todo el bote', () => {
  const d = gameDeltas(game({ priceCents: 100, cards: { a: 2, b: 2 }, lineWinners: ['a'], bingoWinners: ['a'] }));
  assert.deepEqual(d.a.won, r(400));
  assert.deepEqual(d.b.won, ZERO);
});

test('jugador añadido a mitad de noche solo cuenta lo que jugó', () => {
  const night = {
    id: 'n',
    games: [
      game({ id: 'g1', priceCents: 100, cards: { a: 1, b: 1 }, lineWinners: ['a'], bingoWinners: ['b'] }),
      game({ id: 'g2', priceCents: 100, cards: { a: 1, b: 1, c: 1 }, lineWinners: ['c'], bingoWinners: ['c'] }),
    ],
  };
  const bal = nightBalances(night);
  assert.deepEqual(bal.c.paid, r(100));
  assert.deepEqual(bal.c.won, r(300));
  assert.deepEqual(bal.c.net, r(200));
  const total = Object.values(bal).reduce((s, x) => add(s, x.net), ZERO);
  assert.ok(eq(total, ZERO));
});

test('partidas anuladas y en juego no cuentan', () => {
  const closed = game({ id: 'g1', priceCents: 100, cards: { a: 1, b: 1 }, lineWinners: ['a'], bingoWinners: ['b'] });
  const base = nightBalances({ id: 'n', games: [closed] });
  const withOthers = nightBalances({
    id: 'n',
    games: [
      closed,
      game({ id: 'g2', status: 'anulada', priceCents: 100, cards: { a: 3, b: 3 }, bingoWinners: ['a'] }),
      game({ id: 'g3', status: 'en_juego', priceCents: 100, cards: { a: 3, b: 3 } }),
    ],
  });
  assert.deepEqual(withOthers, base);
});

import { lineCents, DEFAULT_LINE_BP } from '../../src/accounting.js';

test('el porcentaje por defecto es 26,67 %', () => assert.equal(DEFAULT_LINE_BP, 2667));

test('línea al 26,67 % redondeada a 0,50 €', () => {
  const pots = [50, 500, 600, 750, 1000, 1500];
  assert.deepEqual(pots.map((p) => lineCents(p, 2667)), [0, 150, 150, 200, 250, 400]);
});

test('línea en los extremos y empate hacia arriba', () => {
  assert.equal(lineCents(750, 0), 0);
  assert.equal(lineCents(750, 10000), 750);
  assert.equal(lineCents(100, 2500), 50);
});

test('gamePrizes usa lineBp de la partida', () => {
  const cards = { a: 3, b: 3, c: 3, d: 3, e: 3 };
  const p = gamePrizes(game({ lineBp: 2667, priceCents: 50, cards, lineWinners: ['a'], bingoWinners: ['b'] }));
  assert.deepEqual(p.line, r(200));
  assert.deepEqual(p.bingo, r(550));
});

test('normal cerrada sin línea con lineBp: todo el bote al bingo', () => {
  const cards = { a: 3, b: 3, c: 3, d: 3, e: 3 };
  assert.deepEqual(gamePrizes(game({ lineBp: 2667, priceCents: 50, cards, bingoWinners: ['a'] })).bingo, r(750));
});

test('línea + bingo = bote, sin negativos, para muchos botes y porcentajes', () => {
  for (const bp of [0, 2667, 10000]) {
    for (let pot = 50; pot <= 3000; pot += 50) {
      const line = lineCents(pot, bp);
      const g = game({ lineBp: bp, priceCents: pot, cards: { a: 1 }, lineWinners: ['a'], bingoWinners: ['a'] });
      const { line: l, bingo } = gamePrizes(g);
      assert.ok(line >= 0 && line <= pot, `${pot} ${bp}`);
      assert.equal(l.n / l.d + bingo.n / bingo.d, pot);
      assert.ok(bingo.n >= 0);
    }
  }
});
