// Canta el número con la voz del navegador, si hay una en español.
const MUTE_KEY = 'bingo-amigos/mute';

export const isMuted = () => globalThis.localStorage?.getItem(MUTE_KEY) === '1';
export const setMuted = (muted) => globalThis.localStorage?.setItem(MUTE_KEY, muted ? '1' : '0');

const synth = () => (typeof window !== 'undefined' && window.speechSynthesis) || null;

// Algunos navegadores cargan las voces más tarde: se piden al cargar.
try { synth()?.getVoices(); } catch { /* sin voz */ }

export function speak(n) {
  const s = synth();
  if (isMuted() || !s || typeof window.SpeechSynthesisUtterance !== 'function') return;
  try {
    const voices = s.getVoices();
    const voice = voices.find((v) => v.lang?.toLowerCase().startsWith('es'));
    // Si las voces ya se cargaron y no hay ninguna en español, mejor callar.
    if (voices.length > 0 && !voice) return;
    s.cancel();
    const u = new window.SpeechSynthesisUtterance(String(n));
    u.lang = voice?.lang ?? 'es-ES';
    if (voice) u.voice = voice;
    u.rate = 0.95;
    s.speak(u);
  } catch {
    // La voz es opcional: el bombo sigue funcionando.
  }
}
