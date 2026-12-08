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

export function settle(centsById) {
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
