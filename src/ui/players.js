import { h } from './dom.js';
import { addPlayer } from '../model.js';

export function render(root, store, go) {
  const { players } = store.get();
  const input = h('input', { id: 'player-name', name: 'name', autocomplete: 'off', maxlength: 30, placeholder: 'Por ejemplo, Marta' });

  const form = h('form', {
    class: 'inline-form',
    onsubmit: (e) => {
      e.preventDefault();
      if (store.update((s) => addPlayer(s, input.value).state)) document.getElementById('player-name')?.focus();
    },
  },
  h('label', { for: 'player-name' }, 'Nombre'),
  input,
  h('button', { class: 'btn btn-primary', type: 'submit' }, 'Añadir jugador'));

  root.append(
    h('section', { class: 'page' },
      h('header', { class: 'page-head' },
        h('button', { class: 'btn btn-ghost', onclick: () => go('#/') }, 'Volver'),
        h('h1', {}, 'Jugadores'),
      ),
      form,
      players.length
        ? h('ul', { class: 'player-list' }, players.map((p) => h('li', {}, p.name)))
        : h('p', { class: 'empty' }, 'Todavía no hay nadie. Añade a los que vais a jugar.'),
    ),
  );
}
