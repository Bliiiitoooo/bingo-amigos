// Saldos y pagos de una noche listos para mostrar.
import { nightBalances } from '../accounting.js';
import { roundToCents, settle } from '../settlement.js';
import { getOpenNight, currentGame, finishNight, annulGame } from '../model.js';
import { playerName } from './dom.js';

const approxCents = (q) => Math.round(q.n / q.d);

export function nightSummary(state, night) {
  const balances = nightBalances(night);
  const ids = state.players.map((p) => p.id).filter((id) => id in balances || night.presentIds.includes(id));
  const exact = Object.fromEntries(ids.map((id) => [id, balances[id]?.net ?? { n: 0, d: 1 }]));
  const net = roundToCents(exact);
  const rows = ids.map((id) => ({
    id,
    name: playerName(state, id),
    paid: balances[id] ? approxCents(balances[id].paid) : 0,
    net: net[id],
  })).map((r) => ({ ...r, won: r.net + r.paid })); // así cada fila cuadra al céntimo
  const transfers = settle(net).map((t) => ({ ...t, fromName: playerName(state, t.from), toName: playerName(state, t.to) }));
  return { rows, transfers };
}

// Finaliza la noche abierta (preguntando antes) y lleva a su liquidación.
export function finishNightFlow(store, go) {
  const night = getOpenNight(store.get());
  if (!night) return;
  const game = currentGame(night);
  const question = game
    ? 'Hay una partida a medias. ¿Anularla y finalizar?'
    : '¿Finalizar la noche y ver quién paga a quién?';
  if (!window.confirm(question)) return;
  const ok = store.update((s) => finishNight(game ? annulGame(s, game.id) : s));
  if (ok) go(`#/liquidacion/${night.id}`);
}
