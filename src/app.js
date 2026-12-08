// Punto de entrada: estado, guardado, avisos y rutas.
import { loadState, saveState } from './storage.js';
import * as home from './ui/home.js';
import * as players from './ui/players.js';
import * as setup from './ui/setup.js';
import * as drum from './ui/drum.js';
import * as balance from './ui/balance.js';
import * as settlement from './ui/settlement.js';
import * as history from './ui/history.js';
import * as backup from './ui/backup.js';

const routes = { '': home, jugadores: players, preparar: setup, bombo: drum,
  saldo: balance, liquidacion: settlement, historial: history, copia: backup,
};

let state = loadState();
const root = document.getElementById('app');

function toast(id, message) {
  const el = document.getElementById(id);
  el.textContent = message;
  el.hidden = false;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.hidden = true; }, 5000);
}

export const notify = (message) => toast('notice', message);
export const showError = (message) => toast('error', message);

export const store = {
  get: () => state,
  // Aplica fn al estado. Si fn lanza, muestra el error y no cambia nada.
  update(fn) {
    let next;
    try {
      next = fn(state);
    } catch (e) {
      showError(e.message);
      return false;
    }
    state = next;
    saveState(state);
    render();
    return true;
  },
};

export function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

export function render() {
  const [name = '', ...params] = location.hash.replace(/^#\/?/, '').split('/');
  const screen = routes[name] ?? home;
  document.getElementById('error').hidden = true;
  root.replaceChildren();
  root.dataset.screen = name || 'inicio';
  screen.render(root, store, go, ...params);
}

window.addEventListener('hashchange', render);
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* sin modo sin conexión */ });
}
