/**
 * Three short sounds, made on the spot from plain tones so that nothing is downloaded. They are off until somebody turns them on, and the choice belongs to
 * the device. Nothing in the game is ever said by sound alone.
 */
const KEY = 'above-the-line:sound';
let on = (() => { try { return localStorage.getItem(KEY) === 'on'; } catch { return false; } })();
let ctx: AudioContext | null = null;
export type Cue = 'greenlight' | 'reviews' | 'opening';
/** Each note is pitch, start and length in seconds, and loudness. */
const NOTES: Record<Cue, [hz: number, at: number, len: number, loud: number][]> = {
  greenlight: [[196, 0, 0.5, 0.5], [293.7, 0.11, 0.5, 0.45], [392, 0.22, 0.9, 0.5]],
  reviews: [[1318, 0, 0.05, 0.25], [1174, 0.09, 0.05, 0.22], [1318, 0.18, 0.05, 0.25], [880, 0.3, 0.35, 0.3]],
  opening: [[130.8, 0, 1.5, 0.5], [196, 0.18, 1.4, 0.4], [261.6, 0.36, 1.3, 0.4], [329.6, 0.54, 1.3, 0.36], [523.3, 0.8, 1.2, 0.3]],
};
export const soundOn = () => on;
export function setSound(v: boolean): void {
  on = v;
  try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* private windows may refuse; the choice then lasts for this visit */ }
  if (v) cue('greenlight');
}
export function cue(name: Cue): void {
  if (!on || typeof AudioContext === 'undefined') return;
  ctx ??= new AudioContext();
  const c = ctx;
  void c.resume().then(() => {
    const out = c.createGain();
    out.gain.value = 0.22;
    out.connect(c.destination);
    for (const [hz, at, len, loud] of NOTES[name]) {
      const [o, g, t] = [c.createOscillator(), c.createGain(), c.currentTime + at];
      o.type = name === 'reviews' ? 'square' : 'triangle';
      o.frequency.value = hz;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loud, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }, () => undefined);
}
