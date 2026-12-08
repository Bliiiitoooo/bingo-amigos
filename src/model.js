// Estado de la app y sus transiciones. Funciones puras: devuelven un estado nuevo
// y lanzan Error con mensaje en español si la operación no es válida.
import { drawBall } from './drum.js';

export const emptyState = () => ({ version: 1, players: [], nights: [] });
export const newId = () => globalThis.crypto.randomUUID();

const isOpen = (n) => n.status === 'en_curso' || n.status === 'pausada';
export const getOpenNight = (state) => state.nights.find(isOpen) ?? null;
export const currentGame = (night) => night?.games.find((g) => g.status === 'en_juego') ?? null;

function fail(msg) { throw new Error(msg); }

// Clona el estado y aplica fn a la noche abierta del clon.
function onNight(state, fn) {
  const s = structuredClone(state);
  const night = getOpenNight(s) ?? fail('No hay ninguna noche abierta');
  fn(night, s);
  return s;
}

function onGame(state, fn) {
  return onNight(state, (night, s) => {
    const game = currentGame(night) ?? fail('No hay ninguna partida en juego');
    fn(game, night, s);
  });
}

export function addPlayer(state, name) {
  const clean = String(name ?? '').trim();
  if (!clean) fail('Escribe un nombre');
  if (state.players.some((p) => p.name.toLowerCase() === clean.toLowerCase())) fail('Ya existe un jugador con ese nombre');
  const id = newId();
  const s = structuredClone(state);
  s.players.push({ id, name: clean });
  return { state: s, id };
}

export function openNight(state) {
  if (getOpenNight(state)) fail('Ya hay una noche abierta');
  const nightId = newId();
  const s = structuredClone(state);
  s.nights.push({
    id: nightId,
    createdAt: new Date().toISOString(),
    finishedAt: null,
    status: 'en_curso',
    basePriceCents: 100,
    supertopMultiplier: 2,
    presentIds: [],
    games: [],
  });
  return { state: s, nightId };
}

export function setNightSettings(state, { basePriceCents, supertopMultiplier }) {
  if (!Number.isInteger(basePriceCents) || basePriceCents <= 0 || basePriceCents % 50 !== 0) {
    fail('El precio del cartón debe ir en pasos de 0,50 €');
  }
  if (!Number.isInteger(supertopMultiplier) || supertopMultiplier < 1) fail('El multiplicador debe ser un número entero de 1 o más');
  return onNight(state, (night) => {
    night.basePriceCents = basePriceCents;
    night.supertopMultiplier = supertopMultiplier;
  });
}

export function setPresent(state, ids) {
  return onNight(state, (night) => { night.presentIds = [...ids]; });
}

export function defaultCards(night) {
  const last = [...night.games].reverse().find((g) => g.status === 'cerrada');
  return Object.fromEntries(night.presentIds.map((id) => [id, last && id in last.cards ? last.cards[id] : 1]));
}

export function startGame(state, { type, cards }) {
  if (type !== 'normal' && type !== 'supertop') fail('Tipo de partida desconocido');
  const values = Object.values(cards);
  if (values.some((n) => !Number.isInteger(n) || n < 0 || n > 3)) fail('Cada jugador puede llevar de 0 a 3 cartones');
  if (values.reduce((a, b) => a + b, 0) < 1) fail('Hace falta al menos un cartón');
  return onNight(state, (night) => {
    if (currentGame(night)) fail('Ya hay una partida en juego');
    night.games.push({
      id: newId(),
      type,
      priceCents: type === 'supertop' ? night.basePriceCents * night.supertopMultiplier : night.basePriceCents,
      cards: { ...cards },
      drawn: [],
      lineWinners: null,
      lineAtBall: null,
      bingoWinners: null,
      status: 'en_juego',
    });
  });
}

export function drawInGame(state, random) {
  return onGame(state, (game) => {
    const ball = drawBall(game.drawn, random);
    if (ball !== null) game.drawn.push(ball);
  });
}

export function undoLastBall(state) {
  return onGame(state, (game) => {
    if (game.drawn.length === 0) fail('No hay bolas que deshacer');
    if (game.lineAtBall === game.drawn.length) fail('No se puede deshacer la bola que dio la línea');
    game.drawn.pop();
  });
}

function checkWinners(game, winnerIds) {
  if (game.drawn.length === 0) fail('Todavía no ha salido ninguna bola');
  if (!winnerIds || winnerIds.length === 0) fail('Elige al menos un ganador');
  if (winnerIds.some((id) => !(game.cards[id] > 0))) fail('Solo pueden ganar jugadores con cartones en esta partida');
}

export function awardLine(state, winnerIds) {
  return onGame(state, (game) => {
    if (game.type === 'supertop') fail('En la supertop no hay línea');
    if (game.lineWinners) fail('La línea ya se ha dado');
    checkWinners(game, winnerIds);
    game.lineWinners = [...winnerIds];
    game.lineAtBall = game.drawn.length;
  });
}

export function awardBingo(state, winnerIds) {
  return onGame(state, (game) => {
    checkWinners(game, winnerIds);
    game.bingoWinners = [...winnerIds];
    game.status = 'cerrada';
  });
}

// Quita la partida en juego mientras no haya salido ninguna bola, para corregir los cartones.
export function cancelGame(state) {
  return onNight(state, (night) => {
    const game = currentGame(night) ?? fail('No hay ninguna partida en juego');
    if (game.drawn.length > 0) fail('Ya han salido bolas: los cartones no se pueden cambiar');
    night.games = night.games.filter((g) => g !== game);
  });
}

export function annulGame(state, gameId) {
  return onNight(state, (night) => {
    const game = night.games.find((g) => g.id === gameId) ?? fail('Partida no encontrada');
    game.status = 'anulada';
  });
}

export function pauseNight(state) {
  return onNight(state, (night) => { night.status = 'pausada'; });
}

export function resumeNight(state) {
  return onNight(state, (night) => { night.status = 'en_curso'; });
}

export function finishNight(state) {
  return onNight(state, (night) => {
    if (currentGame(night)) fail('Hay una partida a medias');
    night.status = 'finalizada';
    night.finishedAt = new Date().toISOString();
  });
}
