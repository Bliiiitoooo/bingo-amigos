import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../../src/model.js';

const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };

function withPlayers(...names) {
  let state = m.emptyState();
  const ids = {};
  for (const name of names) {
    const res = m.addPlayer(state, name);
    state = res.state;
    ids[name] = res.id;
  }
  return { state, ids };
}

function nightWith(...names) {
  const { state, ids } = withPlayers(...names);
  let s = m.openNight(state).state;
  s = m.setPresent(s, Object.values(ids));
  return { state: s, ids };
}

const night = (s) => m.getOpenNight(s);
const game = (s) => m.currentGame(m.getOpenNight(s));

test('emptyState', () => {
  assert.deepEqual(m.emptyState(), { version: 1, players: [], nights: [] });
});

test('addPlayer recorta y rechaza vacíos y repetidos', () => {
  const { state, ids } = withPlayers('  Ana ');
  assert.equal(state.players[0].name, 'Ana');
  assert.equal(state.players[0].id, ids['  Ana ']);
  assert.throws(() => m.addPlayer(state, '   '), /nombre/i);
  assert.throws(() => m.addPlayer(state, 'ana'), /Ya existe/);
});

test('openNight con valores por defecto y solo una abierta', () => {
  const { state, nightId } = m.openNight(m.emptyState());
  const n = night(state);
  assert.equal(n.id, nightId);
  assert.equal(n.status, 'en_curso');
  assert.equal(n.basePriceCents, 100);
  assert.equal(n.supertopMultiplier, 2);
  assert.equal(n.finishedAt, null);
  assert.deepEqual(n.games, []);
  assert.throws(() => m.openNight(state), /noche abierta/);
});

test('setNightSettings valida precio y multiplicador', () => {
  const { state } = nightWith('Ana');
  const s = m.setNightSettings(state, { basePriceCents: 150, supertopMultiplier: 3 });
  assert.equal(night(s).basePriceCents, 150);
  assert.equal(night(s).supertopMultiplier, 3);
  assert.throws(() => m.setNightSettings(state, { basePriceCents: 75, supertopMultiplier: 2 }), /0,50/);
  assert.throws(() => m.setNightSettings(state, { basePriceCents: 0, supertopMultiplier: 2 }));
  assert.throws(() => m.setNightSettings(state, { basePriceCents: 100, supertopMultiplier: 0 }));
  assert.throws(() => m.setNightSettings(state, { basePriceCents: 100, supertopMultiplier: 1.5 }));
});

test('recorrido completo de una partida normal', () => {
  const { state, ids } = nightWith('A', 'B');
  let s = m.startGame(state, { type: 'normal', cards: { [ids.A]: 2, [ids.B]: 1 } });
  s = m.drawInGame(s, seq(0));
  s = m.drawInGame(s, seq(0));
  s = m.drawInGame(s, seq(0));
  assert.deepEqual(game(s).drawn, [1, 2, 3]);
  s = m.awardLine(s, [ids.A]);
  assert.deepEqual(game(s).lineWinners, [ids.A]);
  assert.equal(game(s).lineAtBall, 3);
  s = m.awardBingo(s, [ids.B]);
  const n = night(s);
  assert.equal(n.games.length, 1);
  assert.equal(n.games[0].status, 'cerrada');
  assert.equal(n.games[0].priceCents, 100);
  assert.deepEqual(n.games[0].bingoWinners, [ids.B]);
  assert.equal(m.currentGame(n), null);
});

test('supertop usa precio base × multiplicador', () => {
  const { state, ids } = nightWith('A');
  let s = m.setNightSettings(state, { basePriceCents: 150, supertopMultiplier: 2 });
  s = m.startGame(s, { type: 'supertop', cards: { [ids.A]: 1 } });
  assert.equal(game(s).priceCents, 300);
});

test('startGame valida cartones y partida en juego', () => {
  const { state, ids } = nightWith('A', 'B');
  assert.throws(() => m.startGame(state, { type: 'normal', cards: { [ids.A]: 4 } }), /0 a 3/);
  assert.throws(() => m.startGame(state, { type: 'normal', cards: { [ids.A]: 0, [ids.B]: 0 } }), /al menos un cartón/);
  const s = m.startGame(state, { type: 'normal', cards: { [ids.A]: 1 } });
  assert.throws(() => m.startGame(s, { type: 'normal', cards: { [ids.A]: 1 } }), /en juego/);
});

test('validaciones de línea y bingo', () => {
  const { state, ids } = nightWith('A', 'B');
  let s = m.startGame(state, { type: 'normal', cards: { [ids.A]: 1, [ids.B]: 0 } });
  assert.throws(() => m.awardLine(s, [ids.A]), /bola/);
  s = m.drawInGame(s, seq(0));
  assert.throws(() => m.awardLine(s, []), /ganador/);
  assert.throws(() => m.awardLine(s, [ids.B]), /cartones/);
  s = m.awardLine(s, [ids.A]);
  assert.throws(() => m.awardLine(s, [ids.A]), /ya se ha dado/i);
  assert.throws(() => m.awardBingo(s, [ids.B]), /cartones/);

});

test('no hay línea en supertop', () => {
  const { state, ids } = nightWith('A');
  let s = m.startGame(state, { type: 'supertop', cards: { [ids.A]: 1 } });
  s = m.drawInGame(s, seq(0));
  assert.throws(() => m.awardLine(s, [ids.A]), /supertop/);
});

test('deshacer la última bola', () => {
  const { state, ids } = nightWith('A');
  let s = m.startGame(state, { type: 'normal', cards: { [ids.A]: 1 } });
  assert.throws(() => m.undoLastBall(s), /bolas/);
  s = m.drawInGame(s, seq(0));
  s = m.drawInGame(s, seq(0));
  s = m.undoLastBall(s);
  assert.deepEqual(game(s).drawn, [1]);
  s = m.awardLine(s, [ids.A]);
  assert.throws(() => m.undoLastBall(s), /línea/);
  s = m.drawInGame(s, seq(0));
  s = m.undoLastBall(s);
  assert.deepEqual(game(s).drawn, [1]);
});

test('drawInGame no hace nada tras 90 bolas', () => {
  const { state, ids } = nightWith('A');
  let s = m.startGame(state, { type: 'normal', cards: { [ids.A]: 1 } });
  for (let i = 0; i < 91; i++) s = m.drawInGame(s, seq(0));
  assert.equal(game(s).drawn.length, 90);
});

test('defaultCards repite la última partida cerrada y da 1 a los nuevos', () => {
  const { state, ids } = nightWith('A', 'B');
  assert.deepEqual(m.defaultCards(night(state)), { [ids.A]: 1, [ids.B]: 1 });
  let s = m.startGame(state, { type: 'normal', cards: { [ids.A]: 2, [ids.B]: 1 } });
  s = m.drawInGame(s, seq(0));
  s = m.awardBingo(s, [ids.A]);
  assert.deepEqual(m.defaultCards(night(s)), { [ids.A]: 2, [ids.B]: 1 });
  const res = m.addPlayer(s, 'C');
  s = m.setPresent(res.state, [ids.A, ids.B, res.id]);
  assert.deepEqual(m.defaultCards(night(s)), { [ids.A]: 2, [ids.B]: 1, [res.id]: 1 });
});

test('annulGame, pausar, reanudar y finalizar', () => {
  const { state, ids } = nightWith('A');
  let s = m.startGame(state, { type: 'normal', cards: { [ids.A]: 1 } });
  s = m.pauseNight(s);
  assert.equal(night(s).status, 'pausada');
  s = m.resumeNight(s);
  assert.equal(night(s).status, 'en_curso');
  assert.throws(() => m.finishNight(s), /a medias/);
  const gid = game(s).id;
  s = m.annulGame(s, gid);
  assert.equal(night(s).games[0].status, 'anulada');
  const nid = night(s).id;
  s = m.finishNight(s);
  assert.equal(m.getOpenNight(s), null);
  const done = s.nights.find((n) => n.id === nid);
  assert.equal(done.status, 'finalizada');
  assert.ok(done.finishedAt);
});

test('las funciones no mutan el estado de entrada', () => {
  const { state, ids } = nightWith('A', 'B');
  const before = structuredClone(state);
  let s = m.startGame(state, { type: 'normal', cards: { [ids.A]: 1, [ids.B]: 1 } });
  assert.deepEqual(state, before);
  const before2 = structuredClone(s);
  s = m.drawInGame(s, seq(0));
  s = m.awardLine(s, [ids.A]);
  m.awardBingo(s, [ids.B]);
  m.pauseNight(s);
  assert.deepEqual(before2.nights[0].games[0].drawn, []);
});

test('cancelGame quita la partida si aún no ha salido ninguna bola', () => {
  const { state, ids } = nightWith('A', 'B');
  let s = m.startGame(state, { type: 'normal', cards: { [ids.A]: 1, [ids.B]: 1 } });
  s = m.cancelGame(s);
  assert.equal(night(s).games.length, 0);
  assert.equal(game(s), null);
  s = m.startGame(s, { type: 'normal', cards: { [ids.A]: 1, [ids.B]: 2 } });
  s = m.drawInGame(s, seq(0));
  assert.throws(() => m.cancelGame(s), /bolas/);
});
