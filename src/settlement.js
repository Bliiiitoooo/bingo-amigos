// Liquidación: redondeo a céntimos que cuadra y mínimo de pagos (voraz).
import { r, sub } from './money.js';

const cmp = (a, b) => a.n * b.d - b.n * a.d; // >0 si a > b

export function roundToCents(netById) {
  const keys = Object.keys(netById);
  const rows = keys.map((key, i) => {
    const exact = netById[key];
    const floor = Math.floor(exact.n / exact.d);
    return { key, i, exact, floor, frac: sub(exact, r(floor)) };
  });
  let deficit = -rows.reduce((s, x) => s + x.floor, 0);
  const order = [...rows].sort((a, b) => cmp(b.frac, a.frac) || cmp(b.exact, a.exact) || a.i - b.i);
  for (const row of order) {
    if (deficit <= 0) break;
    row.floor += 1;
    deficit -= 1;
  }
  return Object.fromEntries(rows.map((x) => [x.key, x.floor]));
}

function settleGreedy(centsById) {
  const debtors = [];
  const creditors = [];
  for (const [id, c] of Object.entries(centsById)) {
    if (c < 0) debtors.push({ id, amount: -c });
    else if (c > 0) creditors.push({ id, amount: c });
  }
  const byAmount = (a, b) => b.amount - a.amount;
  const transfers = [];
  while (debtors.length && creditors.length) {
    debtors.sort(byAmount);
    creditors.sort(byAmount);
    const d = debtors[0];
    const c = creditors[0];
    const cents = Math.min(d.amount, c.amount);
    transfers.push({ from: d.id, to: c.id, cents });
    d.amount -= cents;
    c.amount -= cents;
    if (d.amount === 0) debtors.shift();
    if (c.amount === 0) creditors.shift();
  }
  return transfers;
}

export const transferKey = (t) => `${t.from}>${t.to}:${t.cents}`;

const EXACT_LIMIT = 20;

// Mínimo exacto de pagos: partir a los jugadores en el mayor número posible de
// grupos que cuadran a cero; cada grupo de k personas se salda con k − 1 pagos.
export function settle(centsById) {
  const ids = Object.keys(centsById).filter((id) => centsById[id] !== 0);
  if (ids.length > EXACT_LIMIT) return settleGreedy(centsById);
  const n = ids.length;
  const size = 1 << n;
  const sum = new Int32Array(size);
  const best = new Int8Array(size);
  const prev = new Int8Array(size); // índice del jugador quitado en el mejor camino
  for (let mask = 1; mask < size; mask++) {
    const low = 31 - Math.clz32(mask & -mask);
    sum[mask] = sum[mask & (mask - 1)] + centsById[ids[low]];
    let bestVal = -1;
    for (let i = 0; i < n; i++) {
      if (!(mask & (1 << i))) continue;
      const v = best[mask ^ (1 << i)];
      if (v > bestVal) { bestVal = v; prev[mask] = i; }
    }
    best[mask] = bestVal + (sum[mask] === 0 ? 1 : 0);
  }
  // Recorre el mejor camino desde el total; cada tramo entre dos subconjuntos
  // que suman cero es un grupo independiente.
  const transfers = [];
  let mask = size - 1;
  let group = [];
  while (mask) {
    const i = prev[mask];
    group.push(ids[i]);
    mask ^= 1 << i;
    if (sum[mask] === 0) {
      transfers.push(...settleGreedy(Object.fromEntries(group.map((id) => [id, centsById[id]]))));
      group = [];
    }
  }
  return transfers;
}
