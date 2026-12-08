// Guardado en el dispositivo y copia de seguridad.
import { emptyState } from './model.js';

export const STORAGE_KEY = 'bingo-amigos/v1';
export const RECOVERY_KEY = 'bingo-amigos/recuperacion';
const INVALID = 'El archivo no es una copia válida de Bingo entre amigos';

const isInt = (x) => Number.isInteger(x);
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const optBp = (x) => x === undefined || (isInt(x) && x >= 0 && x <= 10000);
const NIGHT_STATUS = ['en_curso', 'pausada', 'finalizada'];
const GAME_STATUS = ['en_juego', 'cerrada', 'anulada'];

function validWinners(w, cards) {
  return w === null || (Array.isArray(w) && w.length > 0 && w.every((id) => cards[id] > 0));
}

function validGame(g, playerIds) {
  if (!isObj(g) || typeof g.id !== 'string') return false;
  if (!['normal', 'supertop'].includes(g.type) || !GAME_STATUS.includes(g.status)) return false;
  if (!isInt(g.priceCents) || g.priceCents <= 0) return false;
  if (!isObj(g.cards) || !Object.entries(g.cards).every(([id, n]) => playerIds.has(id) && isInt(n) && n >= 0 && n <= 3)) return false;
  if (!Array.isArray(g.drawn) || g.drawn.length > 90 || new Set(g.drawn).size !== g.drawn.length) return false;
  if (!g.drawn.every((b) => isInt(b) && b >= 1 && b <= 90)) return false;
  if (!validWinners(g.lineWinners, g.cards) || !validWinners(g.bingoWinners, g.cards)) return false;
  if (g.type === 'supertop' && g.lineWinners !== null) return false;
  if (g.lineAtBall !== null && !(isInt(g.lineAtBall) && g.lineAtBall >= 1 && g.lineAtBall <= g.drawn.length)) return false;
  if (g.status === 'cerrada' && g.bingoWinners === null) return false;
  return optBp(g.lineBp);
}

function validNight(n, playerIds) {
  if (!isObj(n) || typeof n.id !== 'string' || !NIGHT_STATUS.includes(n.status)) return false;
  if (typeof n.createdAt !== 'string') return false;
  if (n.status === 'finalizada' ? typeof n.finishedAt !== 'string' : n.finishedAt !== null) return false;
  if (!isInt(n.basePriceCents) || n.basePriceCents <= 0 || !isInt(n.supertopMultiplier) || n.supertopMultiplier < 1) return false;
  if (!Array.isArray(n.presentIds) || !n.presentIds.every((id) => playerIds.has(id))) return false;
  if (!optBp(n.lineBp)) return false;
  if (n.paid !== undefined && !(Array.isArray(n.paid) && n.paid.every((k) => typeof k === 'string'))) return false;
  if (!Array.isArray(n.games) || !n.games.every((g) => validGame(g, playerIds))) return false;
  const inPlay = n.games.filter((g) => g.status === 'en_juego').length;
  return inPlay <= (n.status === 'finalizada' ? 0 : 1);
}

function isValid(s) {
  if (!isObj(s) || s.version !== 1 || !Array.isArray(s.players) || !Array.isArray(s.nights)) return false;
  if (!s.players.every((p) => isObj(p) && typeof p.id === 'string' && typeof p.name === 'string'
    && (p.hidden === undefined || typeof p.hidden === 'boolean'))) return false;
  const playerIds = new Set(s.players.map((p) => p.id));
  if (playerIds.size !== s.players.length) return false;
  if (!s.nights.every((n) => validNight(n, playerIds))) return false;
  return s.nights.filter((n) => n.status !== 'finalizada').length <= 1;
}

export function loadState(storage = globalThis.localStorage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return emptyState();
  try {
    const s = JSON.parse(raw);
    if (isValid(s)) return s;
  } catch {
    // ilegible: se guarda aparte abajo
  }
  // No se tira nada: se guarda el contenido original para poder recuperarlo.
  storage.setItem(RECOVERY_KEY, raw);
  return emptyState();
}

export function saveState(state, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export const exportState = (state) => JSON.stringify(state, null, 2);

export function importState(text) {
  let s;
  try {
    s = JSON.parse(text);
  } catch {
    throw new Error(INVALID);
  }
  if (!isValid(s)) throw new Error(INVALID);
  return s;
}
