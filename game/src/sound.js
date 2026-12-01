// Programmatic sound effects with WebAudio: no audio files, no network.
// Every effect is a few oscillators and a noise buffer shaped by an envelope.
// The context is created on the first user gesture (browsers block audio before
// that); M toggles mute.

export function makeSound() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() { noise(0.09, 0.25, 900, 300); tone(140, 0.08, 'triangle', 0.12, 70); },
    swing() { noise(0.12, 0.12, 1800, 500); },
    wolfHit() { noise(0.15, 0.3, 500, 150); tone(90, 0.18, 'sawtooth', 0.16, 45); },
    pickup() { tone(660, 0.09, 'sine', 0.14, 990); },
    build() { tone(392, 0.12, 'triangle', 0.16); setTimeout(() => tone(523, 0.14, 'triangle', 0.16), 90); setTimeout(() => tone(659, 0.2, 'triangle', 0.16), 180); },
    eat() { noise(0.07, 0.2, 700, 400); setTimeout(() => noise(0.07, 0.18, 600, 350), 110); },
    hurt() { tone(220, 0.25, 'sawtooth', 0.2, 90); },
    deny() { tone(160, 0.14, 'square', 0.1, 120); },
    night() { tone(196, 0.7, 'sine', 0.12, 98); tone(147, 0.9, 'sine', 0.1, 73); },
    dawn() { tone(523, 0.16, 'sine', 0.12); setTimeout(() => tone(659, 0.16, 'sine', 0.12), 120); setTimeout(() => tone(784, 0.3, 'sine', 0.12), 240); },
    click() { tone(880, 0.05, 'sine', 0.08); },
  };
}
