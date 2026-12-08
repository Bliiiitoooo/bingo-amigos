import { h, redirect } from './dom.js';
import { formatEuros, formatSigned, formatDate, shareText } from '../format.js';
import { nightSummary } from './summary.js';
import { notify, showError } from '../app.js';

export function render(root, store, go, nightId) {
  const state = store.get();
  const night = state.nights.find((n) => n.id === nightId);
  if (!night) { redirect(go, '#/'); return; }
  const { rows, transfers } = nightSummary(state, night);
  const date = new Date(night.finishedAt ?? night.createdAt);
  const sorted = [...rows].sort((a, b) => b.net - a.net);

  const share = async () => {
    const text = shareText({ date, rows: sorted, transfers });
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        notify('Copiado');
      }
    } catch (e) {
      if (e?.name !== 'AbortError') showError('No se ha podido compartir. Prueba de nuevo.');
    }
  };

  root.append(
    h('section', { class: 'page settle' },
      h('header', { class: 'page-head' },
        h('button', { class: 'btn btn-ghost', onclick: () => go('#/') }, 'Volver'),
        h('h1', {}, `Cuentas del ${formatDate(date)}`),
        h('button', { class: 'btn btn-primary', onclick: share }, 'Compartir'),
      ),
      h('div', { class: 'settle-grid' },
        h('div', { class: 'panel' },
          h('h2', {}, 'Pagos para quedar en paz'),
          transfers.length
            ? h('ol', { class: 'transfers' }, transfers.map((t) => h('li', { 'data-role': 'transfer' },
              `${t.fromName} paga ${formatEuros(t.cents)} a ${t.toName}`)))
            : h('p', { class: 'empty' }, 'Nadie debe nada.')),
        h('div', { class: 'panel' },
          h('h2', {}, 'Saldos'),
          h('ul', { class: 'net-list' }, sorted.map((r) => h('li', { 'data-player': r.name },
            h('span', {}, r.name),
            h('span', { 'data-role': 'net', class: r.net > 0 ? 'pos' : r.net < 0 ? 'neg' : '' }, formatSigned(r.net)))))),
      ),
    ),
  );
}
