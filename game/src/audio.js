// Procedural sound: every effect is synthesised with WebAudio, so the game
// ships no audio files and makes no network request. Silent until the first
// user gesture, as browsers require, and a no-op when audio is unavailable.
export function createAudio() {
  return { ctx: null, master: null, muted: false, cheerUntil: 0 };
}

export function unlockAudio(audio) {
  try {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
  } catch {
    audio.ctx = null;
  }
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // A failed effect is never a failed game.
  }
}

function noiseBurst(audio, dur, vol, filterFreq) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t = audio.ctx.currentTime;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start(t);
  } catch {
    // A failed effect is never a failed game.
  }
}

export function sfxKick(audio) {
  noiseBurst(audio, 0.09, 0.5, 900);
  tone(audio, 160, 0.1, 'sine', 0.5, 60);
}

export function sfxClick(audio) {
  tone(audio, 660, 0.06, 'square', 0.12);
}

export function sfxWhistle(audio, long) {
  tone(audio, 2350, long ? 0.7 : 0.25, 'square', 0.16);
  setTimeout(() => tone(audio, 2350, long ? 0.7 : 0.25, 'square', 0.16), long ? 750 : 300);
}

export function sfxCheer(audio) {
  noiseBurst(audio, 1.6, 0.55, 1400);
  tone(audio, 523, 0.5, 'triangle', 0.1, 784);
}
