import { h, playerName, redirect } from './dom.js';
import { getOpenNight, currentGame, annulGame } from '../model.js';
import { gamePotCents } from '../accounting.js';
import { formatEuros } from '../format.js';
import { playerCards } from './cards.js';
import { nightSummary, finishNightFlow } from './summary.js';

const STATUS = { cerrada: 'Jugada', anulada: 'Anulada', en_juego: 'En juego' };

export function render(root, store, go) {
  const state = store.get();
  const night = getOpenNight(state);
  if (!night) { redirect(go, '#/'); return; }
  const summary = nightSummary(state, night);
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
      h('section', { class: 'cards-section' },
        h('p', { class: 'hint' }, 'Así quedarían los pagos si acabarais ahora. Se cuentan las partidas terminadas.'),
        summary.rows.length
          ? playerCards(summary, { paidKeys: null })
          : h('p', { class: 'empty' }, 'Todavía no hay cuentas: jugad una partida.')),
      night.games.length > 0 && h('div', { class: 'panel' },
        h('h2', {}, 'Partidas'),
        h('ul', { class: 'game-list' }, games)),
    ),
  );
}
