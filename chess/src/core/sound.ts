/**
 * Lightweight Web Audio synthesizer for Bàn Cờ.
 * Every sound (wood click, place, capture, check, win, draw) is synthesized at
 * runtime — no external audio assets required.
 */

const MUTED_KEY = 'banco:muted:v1';
const MASTER_LEVEL = 0.8;

interface ToneOptions {
  freq: number;
  endFreq?: number;
  type?: OscillatorType;
  duration: number;
  gain?: number;
  delay?: number;
  attack?: number;
  filterHz?: number;
  filterType?: BiquadFilterType;
}

interface NoiseOptions {
  duration: number;
  gain?: number;
  delay?: number;
  filterType?: BiquadFilterType;
  filterStart: number;
  filterEnd?: number;
  q?: number;
  attack?: number;
}

class SfxEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private mutedLoaded = false;

  private ensureMutedLoaded(): void {
    if (this.mutedLoaded || typeof window === 'undefined') return;
    this.mutedLoaded = true;
    try {
      this.muted = window.localStorage.getItem(MUTED_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    this.ensureMutedLoaded();
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : MASTER_LEVEL;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      return ctx;
    } catch {
      return null;
    }
  }

  private prepare(): { ctx: AudioContext; master: GainNode } | null {
    this.ensureMutedLoaded();
    if (this.muted) return null;
    const ctx = this.ensure();
    if (!ctx || !this.master) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore: next user gesture will resume.
      });
    }
    return { ctx, master: this.master };
  }

  /** Call inside a click / key gesture so the browser unlocks audio. */
  unlock(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  isMuted(): boolean {
    this.ensureMutedLoaded();
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.ensureMutedLoaded();
    this.muted = muted;
    this.mutedLoaded = true;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTED_KEY, muted ? '1' : '0');
      } catch {
        // Ignore storage failures (private mode / quota).
      }
    }
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : MASTER_LEVEL, now, 0.02);
    }
  }

  toggleMuted(): boolean {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
  }

  /* ------------------------------------------------------------------ */
  /* Primitives                                                          */
  /* ------------------------------------------------------------------ */

  private tone(ctx: AudioContext, master: GainNode, options: ToneOptions): void {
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
    const attack = Math.max(0.001, options.attack ?? 0.004);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + Math.min(attack, options.duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    let node: AudioNode = osc;
    if (options.filterHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = options.filterType ?? 'lowpass';
      filter.frequency.setValueAtTime(options.filterHz, start);
      filter.Q.value = 0.8;
      osc.connect(filter);
      node = filter;
    }
    node.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(end + 0.03);
  }

  private noise(ctx: AudioContext, master: GainNode, options: NoiseOptions): void {
    const start = ctx.currentTime + (options.delay ?? 0);
    const end = start + options.duration;
    const length = Math.max(1, Math.floor(ctx.sampleRate * options.duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = options.filterType ?? 'bandpass';
    filter.Q.value = options.q ?? 1;
    filter.frequency.setValueAtTime(Math.max(30, options.filterStart), start);
    if (options.filterEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, options.filterEnd), end);
    }
    const gain = ctx.createGain();
    const level = Math.max(0.0002, options.gain ?? 0.1);
    const attack = Math.max(0.001, options.attack ?? 0.003);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + Math.min(attack, options.duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
    source.stop(end + 0.02);
  }

  /* ------------------------------------------------------------------ */
  /* Game sounds                                                         */
  /* ------------------------------------------------------------------ */

  /** Soft UI tick (also used when selecting a piece). */
  click(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    this.tone(ctx, master, {
      freq: 1180,
      endFreq: 860,
      type: 'triangle',
      duration: 0.045,
      gain: 0.06,
      attack: 0.002,
    });
    this.noise(ctx, master, {
      duration: 0.018,
      gain: 0.02,
      filterStart: 2400,
      filterEnd: 1400,
      q: 1.2,
    });
  }

  /** Wooden tap when placing a stone / moving a piece. */
  place(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    // woody knock body
    this.tone(ctx, master, {
      freq: 310,
      endFreq: 190,
      type: 'sine',
      duration: 0.085,
      gain: 0.2,
      attack: 0.002,
      filterHz: 900,
    });
    this.tone(ctx, master, {
      freq: 170,
      endFreq: 112,
      type: 'triangle',
      duration: 0.11,
      gain: 0.12,
      attack: 0.003,
      filterHz: 520,
    });
    // crisp contact noise
    this.noise(ctx, master, {
      duration: 0.035,
      gain: 0.11,
      filterStart: 1500,
      filterEnd: 650,
      q: 1.4,
    });
  }

  /** Heavier double knock for a capture. */
  capture(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    this.place();
    this.tone(ctx, master, {
      freq: 130,
      endFreq: 62,
      type: 'sine',
      duration: 0.19,
      gain: 0.24,
      delay: 0.035,
    });
    this.noise(ctx, master, {
      duration: 0.12,
      gain: 0.13,
      delay: 0.025,
      filterStart: 900,
      filterEnd: 280,
      q: 0.9,
    });
  }

  /** Short alert when a king is in check. */
  check(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    [932.33, 1174.66].forEach((freq, index) => {
      this.tone(ctx, master, {
        freq,
        type: 'triangle',
        duration: index === 1 ? 0.22 : 0.12,
        gain: 0.11,
        delay: index * 0.11,
        attack: 0.006,
      });
      this.tone(ctx, master, {
        freq: freq * 2,
        type: 'sine',
        duration: 0.1,
        gain: 0.03,
        delay: index * 0.11,
      });
    });
  }

  /** Quiet low buzz for an illegal / ignored action. */
  error(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    this.tone(ctx, master, {
      freq: 190,
      endFreq: 140,
      type: 'triangle',
      duration: 0.13,
      gain: 0.11,
      filterHz: 600,
    });
  }

  /** Warm arpeggio when someone wins. */
  win(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, index) => {
      this.tone(ctx, master, {
        freq,
        type: 'triangle',
        duration: index === notes.length - 1 ? 0.55 : 0.2,
        gain: 0.13,
        delay: index * 0.11,
        attack: 0.008,
      });
      this.tone(ctx, master, {
        freq: freq * 2,
        type: 'sine',
        duration: index === notes.length - 1 ? 0.4 : 0.14,
        gain: 0.035,
        delay: index * 0.11,
      });
    });
  }

  /** Gentle neutral cadence for draws. */
  draw(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    this.tone(ctx, master, { freq: 659.25, type: 'triangle', duration: 0.2, gain: 0.1 });
    this.tone(ctx, master, { freq: 587.33, type: 'triangle', duration: 0.3, gain: 0.1, delay: 0.16 });
  }
}

export const sfx = new SfxEngine();
