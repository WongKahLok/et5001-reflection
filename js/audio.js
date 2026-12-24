/* ==========================================================================
   SOUND — tiny retro sound effects made with the Web Audio API
   (no audio files needed). Press M in game to mute.
   ========================================================================== */
const Sound = (() => {
  let ctx = null;
  let master = null;
  let muted = !CONFIG.START_WITH_SOUND;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /** One note. */
  function tone(freq, dur, { type = 'triangle', vol = 0.3, when = 0 } = {}) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Filtered noise: wind, paper, water. */
  function rustle(from, to, dur, { vol = 0.3, when = 0 } = {}) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + when;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = buf;
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    /** Browsers only allow sound after a click/key press — call on first input. */
    unlock: ensure,
    appear() { tone(587, 0.12, { vol: 0.25 }); tone(880, 0.18, { vol: 0.25, when: 0.1 }); },
    reveal() {
      rustle(260, 1500, 1.5, { vol: 0.35 });
      [392, 523, 659, 784].forEach((f, i) => tone(f, 0.35, { vol: 0.22, when: 0.5 + i * 0.16 }));
    },
    unroll() { rustle(1400, 3600, 0.75, { vol: 0.5 }); tone(523, 0.3, { vol: 0.2, when: 0.35 }); tone(784, 0.45, { vol: 0.2, when: 0.5 }); },
    rollUp() { rustle(3200, 1300, 0.4, { vol: 0.4 }); },
    splash() { rustle(1300 + Math.random() * 500, 500, 0.16, { vol: 0.35 }); },
    fanfare() {
      [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) =>
        tone(f, i === 7 ? 0.5 : 0.14, { vol: 0.35, when: [0, 0.12, 0.24, 0.36, 0.6, 0.78, 0.9, 1.05][i] }));
    },
    toggleMute() { muted = !muted; if (!muted) ensure(); return muted; },
    get muted() { return muted; },
  };
})();
