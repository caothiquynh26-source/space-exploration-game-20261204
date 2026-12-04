// Starlight Surveyor — synthesised sound. One job: short WebAudio bleeps for the
// scan, the discovery and the interface, with no audio files and no network.
let ctx = null;
let muted = false;

/** Create the audio context on the first user gesture; safe to call any time. */
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Toggle mute; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

/** Play one oscillator note: frequency sweep, gain envelope, then stop. */
function note(freqFrom, freqTo, seconds, type, gainValue, delay = 0) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  } catch {
    // Audio is a bonus: a failure here must never break the game.
  }
}

/** A soft blip when the scan dish locks on. */
export function playScanStart() {
  note(520, 880, 0.18, 'sine', 0.08);
}

/** A rising tick while the scan runs (called once per scan step in the loop). */
export function playScanTick(progress) {
  note(700 + progress * 500, 700 + progress * 500, 0.05, 'triangle', 0.03);
}

/** A warm two-note chime when a discovery lands. */
export function playDiscovery() {
  note(523, 523, 0.22, 'sine', 0.1);
  note(784, 784, 0.34, 'sine', 0.1, 0.12);
}

/** A low fanfare when the sector survey completes. */
export function playWin() {
  note(392, 392, 0.25, 'triangle', 0.1);
  note(523, 523, 0.25, 'triangle', 0.1, 0.18);
  note(659, 659, 0.4, 'triangle', 0.12, 0.36);
}

/** A dull tone when the ship is stranded. */
export function playLost() {
  note(220, 110, 0.7, 'sawtooth', 0.06);
}

/** A click for buttons and menu moves. */
export function playClick() {
  note(880, 660, 0.06, 'square', 0.04);
}
