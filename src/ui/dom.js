// Ayuda mínima para crear elementos.
const PROPS = new Set(['checked', 'disabled', 'value', 'hidden', 'selected']);

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs ?? {})) {
    if (val === undefined || val === null || val === false) continue;
    if (key.startsWith('on') && typeof val === 'function') el.addEventListener(key.slice(2).toLowerCase(), val);
    else if (PROPS.has(key)) el[key] = val;
    else if (key === 'class') el.className = val;
    else el.setAttribute(key, val === true ? '' : String(val));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export const playerName = (state, id) => state.players.find((p) => p.id === id)?.name ?? '¿?';

// Redirige después de pintar, salvo que entretanto se haya navegado a otra ruta.
export function redirect(go, target) {
  const from = location.hash;
  queueMicrotask(() => { if (location.hash === from) go(target); });
}
