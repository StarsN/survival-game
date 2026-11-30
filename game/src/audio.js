// Emberwild — a pocketful of sound: short WebAudio blips for chops, pickups,
// crafting and hurt. No audio files, no network; silent until the first input.

let ctx = null;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

/** Unlock audio on the first gesture, so the first chop is allowed to sound. */
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function blip(freq, dur, type, vol, slideTo) {
  const c = ensure();
  if (!c || c.state !== 'running') return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

export const sfx = {
  chop() { blip(190, 0.09, 'triangle', 0.16, 90); },
  pickup() { blip(660, 0.12, 'sine', 0.14, 990); },
  craft() { blip(330, 0.16, 'square', 0.08, 520); blip(520, 0.2, 'sine', 0.1, 780); },
  hurt() { blip(140, 0.22, 'sawtooth', 0.16, 60); },
  eat() { blip(440, 0.1, 'sine', 0.12, 620); },
  wolf() { blip(90, 0.5, 'sawtooth', 0.1, 55); },
  denied() { blip(120, 0.12, 'square', 0.08, 90); },
};
