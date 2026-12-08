// Aritmética exacta con fracciones para importes en céntimos.
// Un Rational es { n, d } con enteros, d > 0 y simplificado.

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

export function r(n, d = 1) {
  if (!Number.isInteger(n) || !Number.isInteger(d)) throw new Error('Fracción con valores no enteros');
  if (d === 0) throw new Error('Denominador cero');
  if (n === 0) return { n: 0, d: 1 };
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

export const ZERO = Object.freeze({ n: 0, d: 1 });

export const add = (a, b) => r(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a, b) => r(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a, b) => r(a.n * b.n, a.d * b.d);
export const neg = (a) => r(-a.n, a.d);
export const eq = (a, b) => a.n * b.d === b.n * a.d;

export function div(a, b) {
  if (b.n === 0) throw new Error('División entre cero');
  return r(a.n * b.d, a.d * b.n);
}
