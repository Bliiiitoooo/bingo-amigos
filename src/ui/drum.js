import { h, playerName, redirect } from './dom.js';
import {
  getOpenNight, currentGame, drawInGame, undoLastBall, awardLine, awardBingo, pauseNight, cancelGame,
} from '../model.js';
import { gamePrizes } from '../accounting.js';
import { formatEuros } from '../format.js';
import { BALLS } from '../drum.js';
import { speak, isMuted, setMuted } from '../speech.js';
import { notify } from '../app.js';

// Estado de la pantalla que sobrevive a los repintados.
const auto = { timer: null, seconds: 5 };
let claim = null; // null | 'line' | 'bingo'
let resumeAuto = false; // si el automático estaba en marcha al cantar

const euros = (q) => formatEuros(Math.round(q.n / q.d));

function stopAuto() {
  clearInterval(auto.timer);
  auto.timer = null;
}

function draw(store) {
  const ok = store.update((s) => drawInGame(s));
  const game = currentGame(getOpenNight(store.get()));
  if (ok && game) speak(game.drawn.at(-1));
  if (!game || game.drawn.length >= BALLS) stopAuto();
}

function startAuto(store) {
  stopAuto();
  auto.timer = setInterval(() => {
    const game = currentGame(getOpenNight(store.get()));
    if (location.hash !== '#/bombo' || !game) { stopAuto(); return; }
    draw(store);
  }, auto.seconds * 1000);
}

function ballEl(n, cls = '') {
  return h('div', { class: `ball ${cls}` }, h('span', {}, String(n)));
}

function board(drawn) {
  const out = new Set(drawn);
  const cells = [];
  for (let n = 1; n <= BALLS; n++) {
    const col = Math.min(Math.floor(n / 10), 8) + 1;
    const row = n === 90 ? 11 : (n % 10) + 1;
    cells.push(h('div', {
      class: out.has(n) ? 'cell drawn' : 'cell',
      'data-ball': n,
      style: `grid-column:${col};grid-row:${row}`,
    }, String(n)));
  }
  return h('div', { class: 'board', role: 'img', 'aria-label': `Tablero: han salido ${drawn.length} bolas` }, cells);
}

function claimPanel(store, go, game, prizes) {
  const isLine = claim === 'line';
  const state = store.get();
  const candidates = Object.entries(game.cards).filter(([, n]) => n > 0).map(([id]) => id);
  const chosen = new Set();
  // Si se canta bingo sin haber dado la línea, el premio de la línea va al bingo.
  const prize = isLine ? prizes.line : gamePrizes({ ...game, status: 'cerrada' }).bingo;

  const confirm = () => {
    const ids = candidates.filter((id) => chosen.has(id));
    const names = ids.map((id) => playerName(state, id));
    const each = ids.length ? euros({ n: prize.n, d: prize.d * ids.length }) : '';
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0];
    const message = `${isLine ? 'Línea' : '¡Bingo!'} para ${list}: ${each}${ids.length > 1 ? ' cada uno' : ''}`;
    claim = null;
    if (isLine) {
      if (!store.update((s) => awardLine(s, ids))) { claim = 'line'; return; }
      notify(message);
      if (resumeAuto) { resumeAuto = false; startAuto(store); go('#/bombo'); }
    } else {
      if (!store.update((s) => awardBingo(s, ids))) { claim = 'bingo'; return; }
      resumeAuto = false;
      notify(message);
      go('#/preparar');
    }
  };

  return h('div', { class: 'claim-backdrop' },
    h('section', { class: 'claim', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'claim-title' },
      h('h2', { id: 'claim-title' }, isLine ? '¿Quién ha cantado línea?' : '¿Quién ha cantado bingo?'),
      h('p', { class: 'hint' }, `Comprueba el cartón con el tablero. Premio: ${euros(prize)}. Si cantan varios con la misma bola, márcalos a todos y se reparte.`),
      h('ul', { class: 'claim-list' }, candidates.map((id) => h('li', {},
        h('label', { class: 'check' },
          h('input', { type: 'checkbox', onchange: (e) => (e.target.checked ? chosen.add(id) : chosen.delete(id)) }),
          h('span', {}, playerName(state, id)))))),
      h('div', { class: 'claim-actions' },
        h('button', {
          class: 'btn btn-ghost',
          onclick: () => {
            claim = null;
            if (resumeAuto) { resumeAuto = false; startAuto(store); }
            go('#/bombo');
          },
        }, 'Cancelar'),
        h('button', { class: `btn ${isLine ? 'btn-line' : 'btn-bingo'}`, onclick: confirm }, 'Confirmar')),
    ),
  );
}

export function render(root, store, go) {
  const night = getOpenNight(store.get());
  const game = currentGame(night);
  if (!game) { stopAuto(); claim = null; resumeAuto = false; redirect(go, night ? '#/preparar' : '#/'); return; }

  const prizes = gamePrizes(game);
  const drawn = game.drawn;
  const current = drawn.at(-1);
  const recent = drawn.slice(-5).reverse();
  const gameNumber = night.games.filter((g) => g.status !== 'anulada').length;
  const lineGiven = Boolean(game.lineWinners);
  const canLine = game.type === 'normal' && !lineGiven;
  const full = drawn.length >= BALLS;

  const openClaim = (kind) => { resumeAuto = auto.timer !== null; stopAuto(); claim = kind; go('#/bombo'); };

  const prizeText = game.type === 'supertop'
    ? `Supertop: bingo ${euros(prizes.bingo)}`
    : lineGiven
      ? `Línea para ${game.lineWinners.map((id) => playerName(store.get(), id)).join(' y ')} · Bingo ${euros(prizes.bingo)}`
      : `Línea ${euros(prizes.line)} · Bingo ${euros(prizes.bingo)}`;

  const seconds = h('select', {
    'aria-label': 'Segundos entre bolas',
    onchange: (e) => { auto.seconds = Number(e.target.value); if (auto.timer) startAuto(store); },
  }, Array.from({ length: 13 }, (_, i) => i + 3).map((s) => h('option', { value: s, selected: s === auto.seconds }, `${s} s`)));

  root.append(
    h('section', { class: 'drum' },
      h('header', { class: 'drum-head' },
        h('h1', {}, `Partida ${gameNumber}`),
        h('p', { class: 'drum-prizes' }, prizeText),
        h('div', { class: 'page-tools' },
          drawn.length === 0 && h('button', {
            class: 'btn btn-ghost',
            onclick: () => { stopAuto(); if (store.update(cancelGame)) go('#/preparar'); },
          }, 'Cambiar cartones'),
          h('button', { class: 'btn btn-ghost', onclick: () => go('#/saldo') }, 'Saldo'),
          h('button', { class: 'btn btn-ghost', onclick: () => { stopAuto(); if (store.update(pauseNight)) go('#/'); } }, 'Pausar'),
        ),
      ),
      h('div', { class: 'drum-stage' },
        h('div', { class: 'drum-ball' },
          current
            ? h('div', { class: 'ball ball-main', 'data-role': 'current-ball', 'aria-live': 'assertive' }, h('span', {}, String(current)))
            : h('div', { class: 'ball ball-main ball-empty', 'data-role': 'current-ball' }, h('span', {}, '')),
          h('div', { class: 'recent', 'data-role': 'recent', 'aria-label': 'Últimas bolas' }, recent.map((n) => ballEl(n, 'ball-small'))),
          h('p', { class: 'counter', 'data-role': 'counter' }, `Bolas: ${drawn.length}/${BALLS}`),
        ),
        board(drawn),
      ),
      h('footer', { class: 'drum-controls' },
        h('div', { class: 'controls-main' },
          h('button', { class: 'btn btn-primary btn-xl', disabled: full, onclick: () => draw(store) }, 'Sacar bola'),
          h('div', { class: 'auto' },
            h('button', {
              class: `btn btn-ghost${auto.timer ? ' is-on' : ''}`,
              'aria-pressed': auto.timer ? 'true' : 'false',
              disabled: full,
              onclick: () => { if (auto.timer) stopAuto(); else startAuto(store); go('#/bombo'); },
            }, 'Auto'),
            seconds),
          h('button', { class: 'btn btn-ghost', disabled: drawn.length === 0, onclick: () => store.update(undoLastBall) }, 'Deshacer'),
          h('button', {
            class: 'btn btn-ghost btn-icon',
            'aria-label': isMuted() ? 'Activar voz' : 'Silenciar voz',
            onclick: () => { setMuted(!isMuted()); go('#/bombo'); },
          }, isMuted() ? '🔇' : '🔊'),
        ),
        h('div', { class: 'controls-claims' },
          canLine && h('button', { class: 'btn btn-line btn-xl', disabled: drawn.length === 0, onclick: () => openClaim('line') }, '¡Línea!'),
          h('button', { class: 'btn btn-bingo btn-xl', disabled: drawn.length === 0, onclick: () => openClaim('bingo') }, '¡Bingo!'),
        ),
      ),
      claim && claimPanel(store, go, game, prizes),
    ),
  );
}
