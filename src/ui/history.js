import { h } from './dom.js';
import { formatDate } from '../format.js';

export function render(root, store, go) {
  const nights = store.get().nights
    .filter((n) => n.status === 'finalizada')
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));

  root.append(
    h('section', { class: 'page' },
      h('header', { class: 'page-head' },
        h('button', { class: 'btn btn-ghost', onclick: () => go('#/') }, 'Volver'),
        h('h1', {}, 'Historial')),
      nights.length
        ? h('ul', { class: 'history' }, nights.map((n) => {
          const played = n.games.filter((g) => g.status === 'cerrada').length;
          return h('li', {},
            h('button', { class: 'history-item', 'data-role': 'night', onclick: () => go(`#/liquidacion/${n.id}`) },
              h('span', { class: 'history-date' }, formatDate(new Date(n.finishedAt))),
              h('span', { class: 'hint' }, `${played} ${played === 1 ? 'partida' : 'partidas'}`)));
        }))
        : h('p', { class: 'empty' }, 'Aquí aparecerán las noches que finalicéis.'),
    ),
  );
}
