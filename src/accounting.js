// Contabilidad: bote, premios y saldos. Todo en céntimos como fracciones exactas.
import { r, ZERO, add, sub, mul, div } from './money.js';

// Reparto antiguo (partidas guardadas sin lineBp): 30 % / 70 % exactos.
const LINE_SHARE = r(30, 100);
const BINGO_SHARE = r(70, 100);

// Porcentaje de línea por defecto en puntos básicos: 26,67 %.
export const DEFAULT_LINE_BP = 2667;

// Línea = bote × porcentaje, redondeada a los 0,50 € más cercanos (empates hacia arriba).
export function lineCents(potCents, lineBp) {
  const num = potCents * lineBp;
  const den = 500000; // 10000 (puntos básicos) × 50 (céntimos por paso)
  return 50 * Math.floor((2 * num + den) / (2 * den));
}

export function gamePotCents(game) {
  const cards = Object.values(game.cards).reduce((s, n) => s + n, 0);
  return cards * game.priceCents;
}

export function gamePrizes(game) {
  const pot = r(gamePotCents(game));
  if (game.type === 'supertop') return { line: ZERO, bingo: pot };
  let line;
  let bingo;
  if (typeof game.lineBp === 'number') {
    const cents = lineCents(gamePotCents(game), game.lineBp);
    line = r(cents);
    bingo = r(gamePotCents(game) - cents);
  } else {
    line = mul(pot, LINE_SHARE);
    bingo = mul(pot, BINGO_SHARE);
  }
  // Si la partida se cerró sin dar la línea, su premio pasa al bingo.
  if (game.status === 'cerrada' && game.lineWinners === null) return { line, bingo: add(bingo, line) };
  return { line, bingo };
}

export function gameDeltas(game) {
  const deltas = {};
  for (const [id, n] of Object.entries(game.cards)) {
    if (n > 0) deltas[id] = { paid: r(n * game.priceCents), won: ZERO };
  }
  const prizes = gamePrizes(game);
  const award = (winners, amount) => {
    if (!winners || winners.length === 0) return;
    const share = div(amount, r(winners.length));
    for (const id of winners) deltas[id].won = add(deltas[id].won, share);
  };
  if (game.type === 'normal') award(game.lineWinners, prizes.line);
  award(game.bingoWinners, prizes.bingo);
  return deltas;
}

export function nightBalances(night) {
  const out = {};
  for (const game of night.games) {
    if (game.status !== 'cerrada') continue;
    for (const [id, d] of Object.entries(gameDeltas(game))) {
      const acc = out[id] ?? { paid: ZERO, won: ZERO };
      out[id] = { paid: add(acc.paid, d.paid), won: add(acc.won, d.won) };
    }
  }
  for (const b of Object.values(out)) b.net = sub(b.won, b.paid);
  return out;
}
