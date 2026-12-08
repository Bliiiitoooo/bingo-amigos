import { h, playerName, redirect } from './dom.js';
import { getOpenNight, currentGame, annulGame } from '../model.js';
import { gamePotCents } from '../accounting.js';
import { formatEuros, formatSigned } from '../format.js';
import { nightSummary, finishNightFlow } from './summary.js';

const STATUS = { cerrada: 'Jugada', anulada: 'Anulada', en_juego: 'En juego' };

export function render(root, store, go) {
  const state = store.get();
  const night = getOpenNight(state);
  if (!night) { redirect(go, '#/'); return; }
  const { rows } = nightSummary(state, night);
  const names = (ids) => (ids ?? []).map((id) => playerName(state, id)).join(' y ');
  let number = 0;

  const games = night.games.map((g) => {
    if (g.status !== 'anulada') number += 1;
    const winners = [
      g.lineWinners && `Línea: ${names(g.lineWinners)}`,
      g.bingoWinners && `Bingo: ${names(g.bingoWinners)}`,
    ].filter(Boolean).join('. ');
    return h('li', { class: `game-item is-${g.status}` },
      h('div', {},
        h('p', { class: 'game-title' }, `${g.status === 'anulada' ? 'Anulada' : `Partida ${number}`}, ${g.type === 'supertop' ? 'supertop' : 'normal'}`),
        h('p', { class: 'hint' }, `Bote ${formatEuros(gamePotCents(g))}. ${winners || STATUS[g.status]}`)),
      g.status === 'cerrada' && h('button', {
        class: 'btn btn-ghost',
        onclick: () => {
          if (window.confirm('¿Anular esta partida? Se devuelve lo que se puso y se quita lo que se ganó.')) {
            store.update((s) => annulGame(s, g.id));
          }
        },
      }, 'Anular partida'));
  });

  root.append(
    h('section', { class: 'page' },
      h('header', { class: 'page-head' },
        h('button', { class: 'btn btn-ghost', onclick: () => go(currentGame(night) ? '#/bombo' : '#/preparar') }, 'Volver'),
        h('h1', {}, 'Saldo de la noche'),
        h('button', { class: 'btn btn-primary', onclick: () => finishNightFlow(store, go) }, 'Finalizar'),
      ),
      h('div', { class: 'panel' },
        rows.length
          ? h('table', { class: 'balance' },
            h('thead', {}, h('tr', {},
              h('th', { scope: 'col' }, 'Jugador'),
              h('th', { scope: 'col' }, 'Ha puesto'),
              h('th', { scope: 'col' }, 'Ha ganado'),
              h('th', { scope: 'col' }, 'Saldo'))),
            h('tbody', {}, rows.map((r) => h('tr', { 'data-player': r.name },
              h('th', { scope: 'row' }, r.name),
              h('td', { 'data-role': 'paid' }, formatEuros(r.paid)),
              h('td', { 'data-role': 'won' }, formatEuros(r.won)),
              h('td', { 'data-role': 'net', class: r.net > 0 ? 'pos' : r.net < 0 ? 'neg' : '' }, formatSigned(r.net))))))
          : h('p', { class: 'empty' }, 'Todavía no hay cuentas: jugad una partida.'),
        h('p', { class: 'hint' }, 'Se cuentan las partidas terminadas. Los importes exactos se redondean al céntimo solo al liquidar.')),
      night.games.length > 0 && h('div', { class: 'panel' },
        h('h2', {}, 'Partidas'),
        h('ul', { class: 'game-list' }, games)),
    ),
  );
}
