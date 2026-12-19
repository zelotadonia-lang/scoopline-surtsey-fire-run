// Procedural WebAudio: twin radial engines, wind, spray and radio-ish
// chimes. Nothing is loaded; the context starts on the first key or click.

export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null;
  let muted = false;

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engine.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engine.start();

    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
  }

  function blip(freq, seconds, type = 'sine', gain = 0.12) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    start,
    toggleMute() { muted = !muted; return muted; },
    update(speed, throttle, scooping) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(48 + throttle * 58, t, 0.1);
      engineGain.gain.setTargetAtTime(muted ? 0 : 0.028 + throttle * 0.05, t, 0.1);
      windGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.09, speed / 900) + (scooping ? 0.05 : 0), t, 0.15);
    },
    cue(name) {
      if (!ctx || muted) return;
      if (name === 'ring') { blip(880, 0.18); setTimeout(() => blip(1318, 0.24), 110); }
      if (name === 'full') blip(659, 0.3, 'triangle', 0.14);
      if (name === 'drop') blip(196, 0.5, 'sine', 0.16);
      if (name === 'extinguish') { blip(523, 0.22); setTimeout(() => blip(784, 0.34), 140); }
      if (name === 'landed') { blip(392, 0.3); setTimeout(() => blip(587, 0.45), 180); }
      if (name === 'crash') blip(73, 0.9, 'sawtooth', 0.22);
    },
  };
}
