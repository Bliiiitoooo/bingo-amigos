// Bombo de 90 bolas sin repetición.
export const BALLS = 90;

export function secureRandom() {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

export function drawBall(drawn, random = secureRandom) {
  const taken = new Set(drawn);
  const left = [];
  for (let b = 1; b <= BALLS; b++) if (!taken.has(b)) left.push(b);
  if (left.length === 0) return null;
  return left[Math.floor(random() * left.length)];
}
