import { h, redirect } from './dom.js';
import {
  getOpenNight, currentGame, defaultCards, setPresent, addPlayer,
  setNightSettings, startGame, pauseNight,
} from '../model.js';
import { gamePotCents, gamePrizes, DEFAULT_LINE_BP } from '../accounting.js';
import { formatEuros } from '../format.js';
import { finishNightFlow } from './summary.js';

// Borrador local de la partida que se está preparando. Se rehace al cambiar de
// noche o cuando termina una partida.
let draft = null;

function draftFor(night) {
  const key = `${night.id}:${night.games.length}`;
  if (!draft || draft.key !== key) {
    draft = {
      key,
      type: 'normal',
      cards: defaultCards(night),
      priceText: (night.basePriceCents / 100).toFixed(2),
      multText: String(night.supertopMultiplier),
      lineText: ((night.lineBp ?? DEFAULT_LINE_BP) / 100).toFixed(2),
    };
  }
  const defaults = defaultCards(night);
  draft.cards = Object.fromEntries(night.presentIds.map((id) => [id, draft.cards[id] ?? defaults[id]]));
  return draft;
}

const parseCents = (text) => Math.round(parseFloat(String(text).replace(',', '.')) * 100);
const parseBp = (text) => Math.round(parseFloat(String(text).replace(',', '.')) * 100);

function summaryLines(d) {
  const base = parseCents(d.priceText);
  const mult = Number(d.multText);
  if (!Number.isFinite(base) || base <= 0) return ['Escribe el precio del cartón'];
  const priceCents = d.type === 'supertop' ? base * mult : base;
  if (!Number.isInteger(priceCents)) return ['Revisa el precio y el multiplicador'];
  const lineBp = parseBp(d.lineText);
  if (d.type === 'normal' && !(lineBp >= 0 && lineBp <= 10000)) return ['Revisa el porcentaje de la línea'];
  const game = { type: d.type, priceCents, cards: d.cards, status: 'en_juego', lineWinners: null, lineBp };
  const pot = gamePotCents(game);
  const { line, bingo } = gamePrizes(game);
  const euros = (q) => formatEuros(Math.round(q.n / q.d));
  return [
    `Cartón: ${formatEuros(priceCents)}`,
    `Bote: ${formatEuros(pot)}`,
    d.type === 'supertop' ? `Bingo ${euros(bingo)}` : `Línea ${euros(line)} · Bingo ${euros(bingo)}`,
  ];
}

export function render(root, store, go) {
  const state = store.get();
  const night = getOpenNight(state);
  if (!night) { redirect(go, '#/'); return; }
  if (currentGame(night)) { redirect(go, '#/bombo'); return; }

  const d = draftFor(night);
  const gameNumber = night.games.filter((g) => g.status !== 'anulada').length + 1;
  const present = new Set(night.presentIds);

  const summary = h('div', { class: 'summary', 'data-role': 'summary', 'aria-live': 'polite' });
  const paintSummary = () => {
    const [first, second, third] = summaryLines(d);
    summary.replaceChildren(
      h('p', { class: 'summary-price' }, first),
      second && h('p', { class: 'summary-pot' }, second),
      third && h('p', { class: 'summary-split' }, third),
    );
  };
  const repaint = () => { root.replaceChildren(); render(root, store, go); };

  const playerRows = state.players.filter((p) => !p.hidden || present.has(p.id)).map((p) => {
    const isIn = present.has(p.id);
    return h('li', { class: `player-row${isIn ? ' is-in' : ''}` },
      h('label', { class: 'check' },
        h('input', {
          type: 'checkbox',
          checked: isIn,
          onchange: (e) => {
            const ids = e.target.checked ? [...night.presentIds, p.id] : night.presentIds.filter((x) => x !== p.id);
            store.update((s) => setPresent(s, ids));
          },
        }),
        h('span', {}, p.name)),
      isIn && h('div', { class: 'segmented', role: 'group', 'aria-label': `Cartones de ${p.name}` },
        [0, 1, 2, 3].map((n) => h('label', {},
          h('input', {
            type: 'radio', name: `cards-${p.id}`, value: n, checked: d.cards[p.id] === n,
            onchange: () => { d.cards[p.id] = n; paintSummary(); },
          }),
          h('span', {}, String(n))))),
    );
  });

  const newName = h('input', { id: 'new-player', autocomplete: 'off', maxlength: 30, placeholder: 'Nombre' });
  const addForm = h('form', {
    class: 'inline-form compact',
    onsubmit: (e) => {
      e.preventDefault();
      store.update((s) => {
        const res = addPlayer(s, newName.value);
        return setPresent(res.state, [...getOpenNight(res.state).presentIds, res.id]);
      });
    },
  },
  h('label', { for: 'new-player', class: 'sr-only' }, 'Nuevo jugador'),
  newName,
  h('button', { class: 'btn btn-ghost', type: 'submit' }, 'Añadir jugador'));

  const typeRadio = (value, label) => h('label', {},
    h('input', {
      type: 'radio', name: 'game-type', value, checked: d.type === value,
      onchange: () => { d.type = value; repaint(); },
    }),
    h('span', {}, label));

  const settings = h('div', { class: 'settings' },
    h('div', { class: 'segmented segmented-wide', role: 'radiogroup', 'aria-label': 'Tipo de partida' },
      typeRadio('normal', 'Normal'), typeRadio('supertop', 'Supertop')),
    h('p', { class: 'hint' }, d.type === 'supertop'
      ? 'Sin línea: todo el bote va al bingo.'
      : 'La línea se lleva su porcentaje del bote, redondeado a 0,50 €, y el bingo el resto.'),
    h('div', { class: 'field' },
      h('label', { for: 'price' }, 'Precio del cartón (€)'),
      h('input', {
        id: 'price', type: 'number', inputmode: 'decimal', min: '0.5', step: '0.5', value: d.priceText,
        oninput: (e) => { d.priceText = e.target.value; paintSummary(); },
      })),
    d.type === 'normal' && h('div', { class: 'field' },
      h('label', { for: 'line-pct' }, 'Línea (%)'),
      h('input', {
        id: 'line-pct', type: 'number', inputmode: 'decimal', min: '0', max: '100', step: '0.01', value: d.lineText,
        oninput: (e) => { d.lineText = e.target.value; paintSummary(); },
      })),
    d.type === 'supertop' && h('div', { class: 'field' },
      h('label', { for: 'mult' }, 'Multiplicador supertop'),
      h('input', {
        id: 'mult', type: 'number', inputmode: 'numeric', min: '1', step: '1', value: d.multText,
        oninput: (e) => { d.multText = e.target.value; paintSummary(); },
      })),
  );

  const start = () => {
    const ok = store.update((s) => {
      const withSettings = setNightSettings(s, {
        basePriceCents: parseCents(d.priceText),
        supertopMultiplier: Number(d.multText),
        lineBp: parseBp(d.lineText),
      });
      return startGame(withSettings, { type: d.type, cards: d.cards });
    });
    if (ok) go('#/bombo');
  };

  root.append(
    h('section', { class: 'page setup' },
      h('header', { class: 'page-head' },
        h('h1', {}, `Partida ${gameNumber}`),
        h('div', { class: 'page-tools' },
          h('button', { class: 'btn btn-ghost', onclick: () => go('#/saldo') }, 'Saldo'),
          h('button', { class: 'btn btn-ghost', onclick: () => { if (store.update(pauseNight)) go('#/'); } }, 'Pausar'),
          h('button', { class: 'btn btn-ghost', onclick: () => finishNightFlow(store, go) }, 'Finalizar'),
        ),
      ),
      h('div', { class: 'setup-grid' },
        h('div', { class: 'panel' },
          h('h2', {}, '¿Quién juega y con cuántos cartones?'),
          state.players.length
            ? h('ul', { class: 'player-rows' }, playerRows)
            : h('p', { class: 'empty' }, 'Añade a los jugadores de esta noche.'),
          addForm),
        h('div', { class: 'panel panel-side' },
          settings,
          summary,
          h('button', { class: 'btn btn-primary btn-xl', onclick: start }, 'Empezar')),
      ),
    ),
  );
  paintSummary();
}
