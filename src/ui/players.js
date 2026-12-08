import { h } from './dom.js';
import { addPlayer, renamePlayer, deletePlayer, setPlayerHidden, playerHasPlayed } from '../model.js';

let editing = null; // id del jugador que se está renombrando

export function render(root, store, go) {
  const state = store.get();
  const visible = state.players.filter((p) => !p.hidden);
  const hidden = state.players.filter((p) => p.hidden);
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

  const renameRow = (p) => {
    const field = h('input', { id: `rename-${p.id}`, value: p.name, maxlength: 30, autocomplete: 'off' });
    queueMicrotask(() => field.focus());
    return h('li', { 'data-player': p.name, class: 'player-item is-editing' },
      h('form', {
        class: 'rename-form',
        onsubmit: (e) => {
          e.preventDefault();
          if (store.update((s) => { const next = renamePlayer(s, p.id, field.value); editing = null; return next; })) return;
        },
      },
      h('label', { for: `rename-${p.id}`, class: 'sr-only' }, `Nuevo nombre de ${p.name}`),
      field,
      h('button', { class: 'btn btn-primary', type: 'submit' }, 'Guardar'),
      h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { editing = null; go('#/jugadores'); } }, 'Cancelar')));
  };

  const playerRow = (p) => {
    if (editing === p.id) return renameRow(p);
    const played = playerHasPlayed(state, p.id);
    return h('li', { 'data-player': p.name, class: 'player-item' },
      h('span', { class: 'player-name' }, p.name),
      h('div', { class: 'player-actions' },
        h('button', { class: 'btn btn-ghost btn-sm', onclick: () => { editing = p.id; go('#/jugadores'); } }, 'Renombrar'),
        played
          ? h('button', {
            class: 'btn btn-ghost btn-sm',
            title: 'Ya ha jugado: deja de salir al preparar partida, pero se queda en el historial',
            onclick: () => store.update((s) => setPlayerHidden(s, p.id, true)),
          }, 'Ocultar')
          : h('button', {
            class: 'btn btn-ghost btn-sm',
            onclick: () => { if (window.confirm(`¿Borrar a ${p.name}?`)) store.update((s) => deletePlayer(s, p.id)); },
          }, 'Borrar')));
  };

  root.append(
    h('section', { class: 'page narrow' },
      h('header', { class: 'page-head' },
        h('button', { class: 'btn btn-ghost', onclick: () => { editing = null; go('#/'); } }, 'Volver'),
        h('h1', {}, 'Jugadores'),
      ),
      form,
      visible.length
        ? h('ul', { class: 'player-manage' }, visible.map(playerRow))
        : h('p', { class: 'empty' }, 'Todavía no hay nadie. Añade a los que vais a jugar.'),
      hidden.length > 0 && h('section', { class: 'panel' },
        h('h2', {}, 'Ocultos'),
        h('p', { class: 'hint' }, 'No salen al preparar partida, pero siguen en las cuentas y el historial.'),
        h('ul', { class: 'player-manage' }, hidden.map((p) => h('li', { 'data-player': p.name, class: 'player-item' },
          h('span', { class: 'player-name' }, p.name),
          h('div', { class: 'player-actions' },
            h('button', { class: 'btn btn-ghost btn-sm', onclick: () => store.update((s) => setPlayerHidden(s, p.id, false)) }, 'Mostrar')))))),
    ),
  );
}
