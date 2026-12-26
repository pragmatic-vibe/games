/**
 * Zero-asset Web Audio synth for BOM NỔ TRÊN TAY.
 * Everything (tick-tock heartbeat, pass swoosh, wrong buzz, BOOM, win fanfare)
 * is generated at runtime with oscillators, filters and noise buffers.
 */

const MASTER_GAIN = 0.85;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

class SfxEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;

  private ticking = false;
  private tickTimer: ReturnType<typeof setTimeout> | null = null;
  private tickToggle = false;
  private intensityGetter: (() => number) | null = null;

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : MASTER_GAIN;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      return ctx;
    } catch {
      return null;
    }
  }

  private prepare(): { ctx: AudioContext; master: GainNode } | null {
    if (this.muted) return null;
    const ctx = this.ensure();
    if (!ctx || !this.master) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Browser declined to resume; the next user gesture will retry.
      });
    }
    return { ctx, master: this.master };
  }

  /** Call from a click / touch / key gesture so the browser unlocks audio. */
  unlock(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, now, 0.02);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /* ------------------------------------------------------------------ */
  /* Primitive helpers                                                   */
  /* ------------------------------------------------------------------ */

  private tone(
    ctx: AudioContext,
    master: GainNode,
    options: {
      freq: number;
      endFreq?: number;
      type?: OscillatorType;
      duration: number;
      gain?: number;
      delay?: number;
      attack?: number;
      filterHz?: number;
      filterType?: BiquadFilterType;
    },
  ): void {
    const start = ctx.currentTime + (options.delay ?? 0);
    const end = start + options.duration;
    const osc = ctx.createOscillator();
    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(1, options.freq), start);
    if (options.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, options.endFreq), end);
    }
    const gain = ctx.createGain();
    const level = Math.max(0.0002, options.gain ?? 0.15);
    const attack = Math.max(0.002, options.attack ?? 0.006);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + Math.min(attack, options.duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    let node: AudioNode = osc;
    if (options.filterHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = options.filterType ?? 'lowpass';
      filter.frequency.setValueAtTime(options.filterHz, start);
      filter.Q.value = 0.9;
      osc.connect(filter);
      node = filter;
    }
    node.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(end + 0.03);
  }

  private noise(
    ctx: AudioContext,
    master: GainNode,
    options: {
      duration: number;
      gain?: number;
      delay?: number;
      filterType?: BiquadFilterType;
      filterStart: number;
      filterEnd?: number;
      q?: number;
      attack?: number;
    },
  ): void {
    const start = ctx.currentTime + (options.delay ?? 0);
    const end = start + options.duration;
    const length = Math.max(1, Math.floor(ctx.sampleRate * options.duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = options.filterType ?? 'lowpass';
    filter.Q.value = options.q ?? 0.8;
    filter.frequency.setValueAtTime(options.filterStart, start);
    if (options.filterEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, options.filterEnd), end);
    }
    const gain = ctx.createGain();
    const level = Math.max(0.0002, options.gain ?? 0.2);
    const attack = Math.max(0.002, options.attack ?? 0.005);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + Math.min(attack, options.duration * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
    source.stop(end + 0.03);
  }

  /* ------------------------------------------------------------------ */
  /* Ticking heartbeat (accelerates with intensity 0..1)                 */
  /* ------------------------------------------------------------------ */

  startTicking(getIntensity: () => number): void {
    this.intensityGetter = getIntensity;
    if (this.ticking) return;
    this.ticking = true;
    this.tickToggle = false;
    this.scheduleTick(40);
  }

  stopTicking(): void {
    this.ticking = false;
    this.intensityGetter = null;
    if (this.tickTimer !== null) {
      clearTimeout(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private scheduleTick(delay: number): void {
    if (this.tickTimer !== null) clearTimeout(this.tickTimer);
    this.tickTimer = setTimeout(() => {
      this.tickTimer = null;
      if (!this.ticking) return;
      const intensity = clamp01(this.intensityGetter?.() ?? 0);
      this.playTick(intensity);
      const baseInterval = 960 - (960 - 150) * Math.pow(intensity, 1.25);
      const jitter = (Math.random() - 0.5) * (60 - 30 * intensity);
      this.scheduleTick(Math.max(90, baseInterval + jitter));
    }, delay);
  }

  private playTick(intensity: number): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    this.tickToggle = !this.tickToggle;
    const high = this.tickToggle;
    const urgency = 0.45 + 0.55 * intensity;
    // Sharp clock click.
    this.tone(ctx, master, {
      freq: high ? 1480 + intensity * 320 : 1040 + intensity * 240,
      type: 'triangle',
      duration: 0.035,
      gain: 0.09 * urgency,
      attack: 0.003,
    });
    // Heartbeat thump underneath.
    this.tone(ctx, master, {
      freq: high ? 82 : 64,
      endFreq: high ? 52 : 42,
      type: 'sine',
      duration: 0.09 + intensity * 0.05,
      gain: 0.16 * urgency,
      attack: 0.008,
    });
    if (intensity > 0.72) {
      this.tone(ctx, master, {
        freq: high ? 2100 : 1800,
        type: 'square',
        duration: 0.02,
        gain: 0.025 * urgency,
        attack: 0.002,
        filterHz: 2600,
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* One-shot SFX                                                        */
  /* ------------------------------------------------------------------ */

  /** Whoosh when the bomb is passed to the next player. */
  pass(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    this.noise(ctx, master, {
      duration: 0.24,
      gain: 0.24,
      filterType: 'bandpass',
      filterStart: 520,
      filterEnd: 2400,
      q: 1.6,
      attack: 0.04,
    });
    this.tone(ctx, master, {
      freq: 340,
      endFreq: 880,
      type: 'triangle',
      duration: 0.2,
      gain: 0.12,
      attack: 0.02,
    });
    this.tone(ctx, master, {
      freq: 880,
      endFreq: 1320,
      type: 'sine',
      duration: 0.14,
      gain: 0.05,
      delay: 0.05,
    });
  }

  /** Wrong answer buzz. */
  wrong(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    this.tone(ctx, master, {
      freq: 165,
      endFreq: 120,
      type: 'sawtooth',
      duration: 0.24,
      gain: 0.14,
      attack: 0.008,
      filterHz: 620,
    });
    this.tone(ctx, master, {
      freq: 110,
      endFreq: 82,
      type: 'square',
      duration: 0.22,
      gain: 0.08,
      attack: 0.008,
      filterHz: 480,
    });
  }

  /** Light UI click. */
  click(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    this.tone(ctx, master, {
      freq: 920,
      endFreq: 720,
      type: 'triangle',
      duration: 0.04,
      gain: 0.07,
      attack: 0.003,
    });
  }

  /** BIG BOOM when the bomb explodes. */
  boom(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    this.stopTicking();

    // Main explosion body.
    this.noise(ctx, master, {
      duration: 1.15,
      gain: 0.75,
      filterType: 'lowpass',
      filterStart: 2200,
      filterEnd: 70,
      q: 0.9,
      attack: 0.004,
    });
    // Sub-bass drop.
    this.tone(ctx, master, {
      freq: 150,
      endFreq: 30,
      type: 'sine',
      duration: 0.85,
      gain: 0.5,
      attack: 0.005,
    });
    this.tone(ctx, master, {
      freq: 92,
      endFreq: 28,
      type: 'triangle',
      duration: 0.6,
      gain: 0.26,
      attack: 0.004,
    });
    // Debris crackles.
    this.noise(ctx, master, {
      duration: 0.35,
      gain: 0.25,
      delay: 0.12,
      filterType: 'bandpass',
      filterStart: 1800,
      filterEnd: 500,
      q: 0.9,
    });
    this.noise(ctx, master, {
      duration: 0.3,
      gain: 0.18,
      delay: 0.28,
      filterType: 'highpass',
      filterStart: 900,
      filterEnd: 300,
      q: 0.7,
    });
  }

  /** Cheerful victory fanfare when one champion remains. */
  win(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, index) => {
      this.tone(ctx, master, {
        freq,
        type: 'triangle',
        duration: index === notes.length - 1 ? 0.5 : 0.16,
        gain: 0.18,
        delay: index * 0.11,
        attack: 0.012,
      });
      this.tone(ctx, master, {
        freq: freq * 2,
        type: 'sine',
        duration: index === notes.length - 1 ? 0.4 : 0.12,
        gain: 0.06,
        delay: index * 0.11,
      });
    });
    // Applause-like noise swell.
    this.noise(ctx, master, {
      duration: 1.2,
      gain: 0.12,
      delay: 0.35,
      filterType: 'bandpass',
      filterStart: 1700,
      filterEnd: 2600,
      q: 0.6,
      attack: 0.25,
    });
  }
}

export const sfx = new SfxEngine();
