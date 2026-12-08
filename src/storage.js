// Guardado en el dispositivo y copia de seguridad.
import { emptyState } from './model.js';

export const STORAGE_KEY = 'bingo-amigos/v1';
const INVALID = 'El archivo no es una copia válida de Bingo entre amigos';

function isValid(s) {
  return (
    s !== null && typeof s === 'object' &&
    s.version === 1 &&
    Array.isArray(s.players) && Array.isArray(s.nights) &&
    s.players.every((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
  );
}

export function loadState(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return emptyState();
    const s = JSON.parse(raw);
    return isValid(s) ? s : emptyState();
  } catch {
    return emptyState();
  }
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
