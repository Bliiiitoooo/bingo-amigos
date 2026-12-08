import { h, redirect } from './dom.js';
import { formatDate, shareText } from '../format.js';
import { playerCards } from './cards.js';
import { setTransferPaid } from '../model.js';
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
      transfers.length
        ? playerCards({ rows, transfers }, {
          paidKeys: new Set(night.paid ?? []),
          onToggle: (key, paid) => store.update((st) => setTransferPaid(st, night.id, key, paid)),
        })
        : h('p', { class: 'empty panel' }, 'Nadie debe nada.'),
    ),
  );
}
