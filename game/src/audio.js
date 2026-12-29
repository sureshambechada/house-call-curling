// Tiny Web Audio synth for House Call: release thump, sweep hiss, stone clack and end bells.
// No sound files and no network; the context starts on the first click or key press.

export function createAudio() {
  let ctx = null;
  let master = null;
  let sweepGain = null;
  let sweepFilter = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ctx.destination);

      // Shared two-second noise buffer for hiss and impacts.
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

      // Continuous sweep bed, faded in while sweeping.
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      sweepFilter = ctx.createBiquadFilter();
      sweepFilter.type = 'bandpass';
      sweepFilter.frequency.value = 1400;
      sweepFilter.Q.value = 0.7;
      sweepGain = ctx.createGain();
      sweepGain.gain.value = 0;
      source.connect(sweepFilter);
      sweepFilter.connect(sweepGain);
      sweepGain.connect(master);
      source.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function tone(freq, start, duration, type = 'sine', gain = 0.2, endFreq = null) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(g);
    g.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function noiseBurst(start, duration, gain, freq, q = 1) {
    if (!ctx || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(start);
    src.stop(start + duration + 0.03);
  }

  const api = {
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = Boolean(value);
      if (master && ctx) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    isMuted() {
      return muted;
    },
    sweep(active, power = 1) {
      if (!ctx || !sweepGain) return;
      const now = ctx.currentTime;
      const target = active && !muted ? 0.16 + 0.12 * power : 0;
      sweepGain.gain.cancelScheduledValues(now);
      sweepGain.gain.linearRampToValueAtTime(target, now + 0.09);
      if (sweepFilter) sweepFilter.frequency.setTargetAtTime(1350 + Math.sin(now * 11) * 320, now, 0.05);
    },
    release(team = 'crimson') {
      if (!ensure()) return;
      const now = ctx.currentTime;
      const base = team === 'crimson' ? 92 : 82;
      tone(base, now, 0.22, 'sine', 0.32, 48);
      noiseBurst(now, 0.16, 0.14, 420, 0.8);
    },
    clack(strength = 100) {
      if (!ensure()) return;
      const now = ctx.currentTime;
      const vol = Math.min(0.45, 0.12 + strength / 1400);
      noiseBurst(now, 0.09, vol, 1750, 2.2);
      tone(880 + Math.min(400, strength * 1.4), now, 0.07, 'triangle', vol * 0.55, 520);
      tone(150, now, 0.12, 'sine', vol * 0.4, 70);
    },
    out() {
      if (!ensure()) return;
      const now = ctx.currentTime;
      tone(220, now, 0.2, 'sine', 0.12, 140);
    },
    endBell(matchComplete = false) {
      if (!ensure()) return;
      const now = ctx.currentTime;
      const notes = matchComplete ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
      notes.forEach((f, i) => {
        tone(f, now + i * 0.11, 0.9, 'sine', 0.16, null);
        tone(f * 2, now + i * 0.11, 0.5, 'triangle', 0.05, null);
      });
    },
    win() {
      if (!ensure()) return;
      const now = ctx.currentTime;
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(f, now + i * 0.1, 1.2, 'sine', 0.17, null);
        tone(f * 1.5, now + i * 0.1 + 0.04, 0.7, 'triangle', 0.05, null);
      });
    },
  };
  return api;
}
