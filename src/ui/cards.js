// Tarjetas por jugador: saldo y una línea por cada pago en el que participa.
import { h } from './dom.js';
import { formatEuros, formatSigned } from '../format.js';
import { transferKey } from '../settlement.js';

const role = (net) => (net > 0 ? 'Le tienen que pagar' : net < 0 ? 'Tiene que pagar' : 'Está en paz');

// summary: { rows: [{ id, name, net }], transfers: [{ from, to, cents, fromName, toName }] }
// paidKeys: Set de claves pagadas, o null para no mostrar el botón.
export function playerCards(summary, { paidKeys = null, onToggle } = {}) {
  const rows = [...summary.rows].sort((a, b) => b.net - a.net);
  return h('div', { class: 'player-cards' }, rows.map((r) => {
    const mine = summary.transfers.filter((t) => t.from === r.id || t.to === r.id);
    return h('article', { class: `player-card ${r.net > 0 ? 'is-creditor' : r.net < 0 ? 'is-debtor' : 'is-even'}`, 'data-player': r.name },
      h('header', { class: 'player-card-head' },
        h('h3', {}, r.name),
        h('span', { class: `player-card-net ${r.net > 0 ? 'pos' : r.net < 0 ? 'neg' : ''}`, 'data-role': 'net' }, formatSigned(r.net))),
      h('p', { class: 'player-card-role' }, role(r.net)),
      mine.map((t) => {
        const out = t.from === r.id;
        const key = transferKey(t);
        const paid = paidKeys?.has(key) ?? false;
        return h('div', { class: `debt ${out ? 'out' : 'in'}${paid ? ' done' : ''}`, 'data-role': 'debt' },
          h('span', { class: 'debt-arrow', 'aria-hidden': 'true' }, out ? '→' : '←'),
          h('span', { class: 'debt-text' }, out ? 'Paga a ' : 'Recibe de ', h('b', {}, out ? t.toName : t.fromName)),
          h('span', { class: 'debt-money' }, formatEuros(t.cents)),
          paidKeys && h('button', {
            class: 'debt-paid',
            'aria-pressed': paid ? 'true' : 'false',
            onclick: () => onToggle?.(key, !paid),
          }, paid ? '✓ Pagado' : 'Marcar pagado'));
      }));
  }));
}
