import { h } from './dom.js';
import { exportState, importState } from '../storage.js';
import { notify, showError } from '../app.js';

const today = () => new Date().toISOString().slice(0, 10);

export function render(root, store, go) {
  const download = () => {
    const blob = new Blob([exportState(store.get())], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `bingo-amigos-${today()}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const file = h('input', {
    type: 'file', accept: 'application/json,.json', class: 'sr-only', id: 'import-file',
    onchange: async (e) => {
      const chosen = e.target.files?.[0];
      e.target.value = '';
      if (!chosen) return;
      let imported;
      try {
        imported = importState(await chosen.text());
      } catch (err) {
        showError(err.message);
        return;
      }
      if (!window.confirm('Esto sustituye todos los datos actuales. ¿Continuar?')) return;
      if (store.update(() => imported)) notify('Copia importada');
    },
  });

  root.append(
    h('section', { class: 'page narrow' },
      h('header', { class: 'page-head' },
        h('button', { class: 'btn btn-ghost', onclick: () => go('#/') }, 'Volver'),
        h('h1', {}, 'Copia de seguridad')),
      h('div', { class: 'panel' },
        h('p', {}, 'Los jugadores y las cuentas se guardan solo en este dispositivo. Exporta una copia de vez en cuando y guárdala o mándatela por WhatsApp.'),
        h('button', { class: 'btn btn-primary', onclick: download }, 'Exportar copia')),
      h('div', { class: 'panel' },
        h('p', {}, 'Para pasar los datos a otro dispositivo o recuperarlos, importa una copia. Sustituye todo lo que hay ahora.'),
        file,
        h('button', { class: 'btn btn-ghost', onclick: () => file.click() }, 'Importar copia')),
    ),
  );
}
