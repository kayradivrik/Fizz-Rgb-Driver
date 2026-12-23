// Procedural Offline Ambient Soundscape Engine (Web Audio API)
// Zero external URLs, zero network, zero ads — smooth fade-in/out & persistent across tabs.

export type ZenLayerId = 'rain' | 'fireplace' | 'brown' | 'wind' | 'pad';

export interface ZenMixerState {
  playing: boolean;
  master: number; // 0..100
  levels: Record<ZenLayerId, number>; // 0..100
}

class ZenAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private layerGains: Partial<Record<ZenLayerId, GainNode>> = {};
  private crackleTimer: number | null = null;
  private dropTimer: number | null = null;
  private state: ZenMixerState = {
    playing: false,
    master: 65,
    levels: {
      rain: 60,
      fireplace: 0,
      brown: 25,
      wind: 20,
      pad: 0,
    },
  };
  private listeners = new Set<(s: ZenMixerState) => void>();

  public getState(): ZenMixerState {
    return { ...this.state, levels: { ...this.state.levels } };
  }

  public subscribe(fn: (s: ZenMixerState) => void): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  private emit() {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'pink' | 'brown' | 'white', seconds = 4): AudioBuffer {
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buf.getChannelData(ch);
      if (type === 'white') {
        for (let i = 0; i < len; i++) out[i] = Math.random() * 2 - 1;
      } else if (type === 'pink') {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520;
          b3 = 0.86650 * b3 + w * 0.3104856;
          b4 = 0.55000 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.065;
          b6 = w * 0.115926;
        }
      } else {
        // Warm deep brown noise (1/f^2)
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          last = (last + 0.02 * w) / 1.02;
          out[i] = Math.max(-1, Math.min(1, last * 3.2));
        }
      }
    }
    return buf;
  }

  private ensureGraph() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.masterGain = master;

    const pinkBuf = this.createNoiseBuffer(ctx, 'pink', 5);
    const brownBuf = this.createNoiseBuffer(ctx, 'brown', 5);

    // 1. Rain: soft filtered pink noise + gentle high-shelf rolloff + occasional soft droplet pings
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = pinkBuf;
    rainSrc.loop = true;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 320;
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 3400;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainHp).connect(rainLp).connect(rainGain).connect(master);
    rainSrc.start();
    this.layerGains.rain = rainGain;

    // 2. Fireplace: deep cozy rumble + random gentle crackles
    const fireSrc = ctx.createBufferSource();
    fireSrc.buffer = brownBuf;
    fireSrc.loop = true;
    const fireLp = ctx.createBiquadFilter();
    fireLp.type = 'lowpass';
    fireLp.frequency.value = 210;
    const fireGain = ctx.createGain();
    fireGain.gain.value = 0;
    fireSrc.connect(fireLp).connect(fireGain).connect(master);
    fireSrc.start();
    this.layerGains.fireplace = fireGain;

    // 3. Brown Noise (Deep Focus Blanket)
    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = brownBuf;
    brownSrc.loop = true;
    const brownLp = ctx.createBiquadFilter();
    brownLp.type = 'lowpass';
    brownLp.frequency.value = 460;
    const brownGain = ctx.createGain();
    brownGain.gain.value = 0;
    brownSrc.connect(brownLp).connect(brownGain).connect(master);
    brownSrc.start();
    this.layerGains.brown = brownGain;

    // 4. Night Wind: LFO-swept resonant pink breeze
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;
    const windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass';
    windBp.frequency.value = 420;
    windBp.Q.value = 2.6;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.09; // ~11s gentle swell
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 210;
    windLfo.connect(windLfoGain).connect(windBp.frequency);
    windLfo.start();
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windBp).connect(windGain).connect(master);
    windSrc.start();
    this.layerGains.wind = windGain;

    // 5. Warm Ambient Pad (Soft Cmaj9 sine/triangle drone with slow filter breath)
    const padGain = ctx.createGain();
    padGain.gain.value = 0;
    const padLp = ctx.createBiquadFilter();
    padLp.type = 'lowpass';
    padLp.frequency.value = 620;
    padLp.connect(padGain).connect(master);

    const padLfo = ctx.createOscillator();
    padLfo.frequency.value = 0.06;
    const padLfoAmt = ctx.createGain();
    padLfoAmt.gain.value = 220;
    padLfo.connect(padLfoAmt).connect(padLp.frequency);
    padLfo.start();

    const freqs = [130.81, 196.0, 246.94, 293.66, 329.63]; // C3 G3 B3 D4 E4
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (idx - 2) * 3.5;
      const og = ctx.createGain();
      og.gain.value = idx === 0 ? 0.08 : 0.038;
      osc.connect(og).connect(padLp);
      osc.start();
    });
    this.layerGains.pad = padGain;

    // Subtle organic fireplace crackles
    this.crackleTimer = window.setInterval(() => {
      if (!this.state.playing || !this.ctx || !this.layerGains.fireplace) return;
      const lvl = this.state.levels.fireplace;
      if (lvl <= 2 || Math.random() > 0.35) return;
      const now = this.ctx.currentTime;
      const clickBuf = this.ctx.createBuffer(1, 240, this.ctx.sampleRate);
      const ch = clickBuf.getChannelData(0);
      for (let i = 0; i < 240; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / 32);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = clickBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800 + Math.random() * 2800;
      const g = this.ctx.createGain();
      g.gain.value = (0.04 + Math.random() * 0.09) * (lvl / 100);
      src.connect(bp).connect(g).connect(this.layerGains.fireplace);
      src.start(now);
    }, 180);

    // Occasional distant gentle raindrop texture
    this.dropTimer = window.setInterval(() => {
      if (!this.state.playing || !this.ctx || !this.layerGains.rain) return;
      const lvl = this.state.levels.rain;
      if (lvl <= 10 || Math.random() > 0.28) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = 900 + Math.random() * 1100;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.045);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.015 * (lvl / 100), now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(g).connect(this.layerGains.rain);
      osc.start(now);
      osc.stop(now + 0.06);
    }, 260);
  }

  private applyGains(rampSec = 0.25) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const targetMaster = this.state.playing ? (this.state.master / 100) * 0.85 : 0.0001;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, targetMaster), now, rampSec * 0.35);

    (Object.keys(this.state.levels) as ZenLayerId[]).forEach((k) => {
      const g = this.layerGains[k];
      if (!g) return;
      const v = this.state.levels[k] / 100;
      // Exponential curve feels much more natural to the ear
      const gainVal = v <= 0.001 ? 0 : Math.pow(v, 1.55) * (k === 'brown' ? 0.55 : k === 'fireplace' ? 0.85 : 0.75);
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(gainVal, now, 0.12);
    });
  }

  public setPlaying(playing: boolean, fadeSec = 0.4) {
    if (playing) {
      this.ensureGraph();
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    this.state = { ...this.state, playing };
    this.applyGains(fadeSec);
    this.emit();
  }

  public setMaster(master: number) {
    this.state = { ...this.state, master: Math.max(0, Math.min(100, master)) };
    this.applyGains(0.15);
    this.emit();
  }

  public setLayer(id: ZenLayerId, level: number) {
    this.state = {
      ...this.state,
      levels: { ...this.state.levels, [id]: Math.max(0, Math.min(100, level)) },
    };
    if (level > 0 && !this.state.playing) {
      this.setPlaying(true);
      return;
    }
    this.applyGains(0.15);
    this.emit();
  }

  public applyPreset(levels: Record<ZenLayerId, number>, autoPlay = true) {
    this.state = { ...this.state, levels: { ...levels } };
    if (autoPlay) {
      this.setPlaying(true, 0.5);
    } else {
      this.applyGains(0.3);
      this.emit();
    }
  }

  public playSoftChime() {
    this.ensureGraph();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = now + i * 0.14;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.09, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.8);
      osc.connect(g).connect(this.ctx!.destination);
      osc.start(t0);
      osc.stop(t0 + 1.9);
    });
  }

  public dispose() {
    if (this.crackleTimer) clearInterval(this.crackleTimer);
    if (this.dropTimer) clearInterval(this.dropTimer);
    try {
      this.ctx?.close();
    } catch {}
    this.ctx = null;
  }
}

export const zenAudio = new ZenAudioEngine();
