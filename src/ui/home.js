import { h } from './dom.js';
import { getOpenNight, currentGame, resumeNight, openNight } from '../model.js';

export function render(root, store, go) {
  const state = store.get();
  const night = getOpenNight(state);
  const played = night ? night.games.filter((g) => g.status === 'cerrada').length : 0;

  const status = night
    ? `Tienes una noche ${night.status === 'pausada' ? 'pausada' : 'abierta'} con ${played} ${played === 1 ? 'partida jugada' : 'partidas jugadas'}.`
    : 'Empieza una noche nueva para sacar bolas y llevar las cuentas.';

  root.append(
    h('section', { class: 'home' },
      h('div', { class: 'home-brand' },
        h('div', { class: 'ball ball-hero', 'aria-hidden': 'true' }, h('span', {}, '90')),
        h('h1', {}, 'Bingo entre amigos'),
        h('p', { class: 'lede' }, status),
      ),
      h('nav', { class: 'home-actions' },
        night && h('button', {
          class: 'btn btn-primary btn-xl',
          onclick: () => {
            store.update(resumeNight);
            go(currentGame(getOpenNight(store.get())) ? '#/bombo' : '#/preparar');
          },
        }, 'Retomar noche'),
        h('button', {
          class: `btn ${night ? 'btn-ghost' : 'btn-primary btn-xl'}`,
          disabled: Boolean(night),
          title: night ? 'Finaliza la noche abierta antes de empezar otra' : null,
          onclick: () => { if (store.update((s) => openNight(s).state)) go('#/preparar'); },
        }, 'Nueva noche'),
        h('div', { class: 'home-secondary' },
          h('button', { class: 'btn btn-ghost', onclick: () => go('#/jugadores') }, 'Jugadores'),
          h('button', { class: 'btn btn-ghost', onclick: () => go('#/historial') }, 'Historial'),
          h('button', { class: 'btn btn-ghost', onclick: () => go('#/copia') }, 'Copia de seguridad'),
        ),
      ),
    ),
  );
}
