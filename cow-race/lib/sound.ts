/**
 * Zero-asset Web Audio SFX synthesizer.
 * Everything is generated at runtime with oscillators, filters and noise.
 * AudioContext is created lazily and only after a user gesture can unlock it.
 */

interface ToneOptions {
  freq: number;
  endFreq?: number;
  type?: OscillatorType;
  duration: number;
  gain?: number;
  delay?: number;
  attack?: number;
  filterHz?: number;
  vibratoHz?: number;
  vibratoDepth?: number;
  detune?: number;
}

interface NoiseOptions {
  duration: number;
  gain?: number;
  delay?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
  filterFreqEnd?: number;
  q?: number;
  attack?: number;
}

/** Recorded cow moo dropped into public/sounds/cow/ (played at race start + boosts). */
const MOO_SAMPLE_URL = '/sounds/cow/dragon-studio-cow-moo-1-472361.mp3';

class SfxEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private mooBuffer: AudioBuffer | null = null;
  private mooLoading: Promise<AudioBuffer | null> | null = null;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.02);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Call from a click/touch/key gesture so the browser allows audio later. */
  unlock(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Browser declined to resume; next user gesture will try again.
      });
    }
    // Warm up the recorded moo sample before the countdown reaches GO.
    void this.loadMooBuffer(ctx);
  }

  /** Fetch + decode the recorded moo mp3 once, then reuse the AudioBuffer. */
  private loadMooBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
    if (this.mooBuffer) return Promise.resolve(this.mooBuffer);
    if (!this.mooLoading) {
      this.mooLoading = fetch(MOO_SAMPLE_URL)
        .then((response) => {
          if (!response.ok) throw new Error(`Cow moo sample failed: HTTP ${response.status}`);
          return response.arrayBuffer();
        })
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          this.mooBuffer = buffer;
          return buffer;
        })
        .catch(() => null)
        .finally(() => {
          this.mooLoading = null;
        });
    }
    return this.mooLoading;
  }

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    const AudioCtor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      const ctx = new AudioCtor();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.85;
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
        // Ignore: will resume on the next gesture.
      });
    }
    void this.loadMooBuffer(ctx);
    return { ctx, master: this.master };
  }

  private tone(options: ToneOptions): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    const {
      freq,
      endFreq,
      type = 'sine',
      duration,
      gain = 0.12,
      delay = 0,
      attack = Math.min(0.025, duration * 0.25),
      filterHz,
      vibratoHz,
      vibratoDepth = 5,
    } = options;

    const start = ctx.currentTime + delay;
    const end = start + duration;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), end);
    }

    let destination: AudioNode = osc;
    if (filterHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz, start);
      filter.Q.value = 0.8;
      osc.connect(filter);
      destination = filter;
    }

    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + Math.max(0.005, attack));
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    destination.connect(envelope);
    envelope.connect(master);

    osc.start(start);
    osc.stop(end + 0.03);

    if (vibratoHz) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(vibratoHz, start);
      lfoGain.gain.setValueAtTime(vibratoDepth, start);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(start);
      lfo.stop(end + 0.03);
    }
  }

  private noise(options: NoiseOptions): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    const {
      duration,
      gain = 0.12,
      delay = 0,
      filterType = 'bandpass',
      filterFreq = 800,
      filterFreqEnd,
      q = 0.9,
      attack = 0.015,
    } = options;

    const frameCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    const start = ctx.currentTime + delay;
    const end = start + duration;
    filter.frequency.setValueAtTime(filterFreq, start);
    if (filterFreqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterFreqEnd), end);
    }

    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + Math.max(0.005, attack));
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);

    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(master);
    source.start(start);
    source.stop(end + 0.02);
  }

  /* ------------------------------------------------------------------ */
  /* Public SFX                                                          */
  /* ------------------------------------------------------------------ */

  /** Countdown beep: step 3, 2, 1 or 0 for "ỤM BÒ!" (GO). */
  countdownBeep(step: 3 | 2 | 1 | 0): void {
    if (step === 0) {
      this.goBeep();
      return;
    }
    const base = 560 + (3 - step) * 95;
    this.tone({
      freq: base,
      type: 'triangle',
      duration: 0.17,
      gain: 0.17,
      attack: 0.008,
    });
    this.tone({
      freq: base * 2,
      type: 'sine',
      duration: 0.12,
      gain: 0.05,
      attack: 0.008,
    });
  }

  goBeep(): void {
    const notes = [784, 988, 1174.7];
    notes.forEach((freq, index) => {
      this.tone({
        freq,
        type: 'triangle',
        duration: index === notes.length - 1 ? 0.42 : 0.16,
        gain: 0.17,
        delay: index * 0.085,
        attack: 0.01,
      });
      this.tone({
        freq: freq * 2,
        type: 'sine',
        duration: index === notes.length - 1 ? 0.36 : 0.12,
        gain: 0.05,
        delay: index * 0.085,
      });
    });
  }

  /**
   * Real recorded cow moo sample, preloaded into Web Audio and played through
   * the master gain (so mute stays in sync). Variants nudge playback rate and
   * loudness slightly for start-of-race excitement vs boost chaos.
   */
  moo(
    variant: 'long' | 'excited' | 'short' = 'long',
    options: { delay?: number; gain?: number } = {},
  ): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    const presets = {
      long: { rate: 1.0, level: 0.42 },
      excited: { rate: 1.05, level: 0.46 },
      short: { rate: 1.16, level: 0.38 },
    } as const;
    const preset = presets[variant];
    const gainScale = options.gain ?? 1;
    const level = preset.level * gainScale;
    if (level <= 0.001) return;
    const rate = preset.rate * (0.985 + Math.random() * 0.03);
    const delay = Math.max(0, options.delay ?? 0);

    const play = (buffer: AudioBuffer): void => {
      if (this.muted || this.ctx !== ctx) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.setValueAtTime(rate, ctx.currentTime);
      const gain = ctx.createGain();
      gain.gain.value = level;
      source.connect(gain);
      gain.connect(master);
      source.start(ctx.currentTime + delay);
    };

    if (this.mooBuffer) {
      play(this.mooBuffer);
      return;
    }
    // First call before preload finished: play as soon as the tiny mp3 decodes.
    void this.loadMooBuffer(ctx).then((buffer) => {
      if (buffer) play(buffer);
    });
  }

  /** Bright cowbell / bell clink. */
  bellClink(): void {
    const partials = [1568, 2093, 3136];
    for (const strike of [0, 0.11]) {
      partials.forEach((freq, index) => {
        this.tone({
          freq: freq * (strike > 0 ? 1.04 : 1),
          type: 'sine',
          duration: 0.36 - index * 0.05,
          gain: 0.055 / (index + 1),
          delay: strike + index * 0.008,
          attack: 0.004,
        });
      });
    }
  }

  /** Random boost: excited moo + bell + quick whoosh. */
  boost(): void {
    this.moo('excited');
    this.bellClink();
    this.noise({
      duration: 0.42,
      gain: 0.09,
      filterType: 'bandpass',
      filterFreq: 500,
      filterFreqEnd: 1900,
      q: 1.1,
      attack: 0.08,
    });
  }

  mudSquelch(): void {
    this.noise({
      duration: 0.36,
      gain: 0.15,
      filterType: 'bandpass',
      filterFreq: 420,
      filterFreqEnd: 170,
      q: 1.4,
      attack: 0.02,
    });
    this.tone({
      freq: 170,
      endFreq: 58,
      type: 'sine',
      duration: 0.26,
      gain: 0.09,
      attack: 0.02,
    });
  }

  grassMunch(): void {
    for (const delay of [0, 0.14]) {
      this.noise({
        duration: 0.075,
        gain: 0.1,
        delay,
        filterType: 'bandpass',
        filterFreq: 950,
        filterFreqEnd: 520,
        q: 1.2,
        attack: 0.008,
      });
    }
  }

  bumpThud(): void {
    this.tone({
      freq: 130,
      endFreq: 54,
      type: 'sine',
      duration: 0.2,
      gain: 0.18,
      attack: 0.006,
    });
    this.noise({
      duration: 0.08,
      gain: 0.09,
      filterType: 'lowpass',
      filterFreq: 480,
      q: 0.7,
      attack: 0.005,
    });
  }

  /** Cheerful victory fanfare. */
  fanfare(): void {
    const melody: { freq: number; at: number; duration: number; gain?: number }[] = [
      { freq: 523.25, at: 0, duration: 0.13 },
      { freq: 659.25, at: 0.13, duration: 0.13 },
      { freq: 783.99, at: 0.26, duration: 0.13 },
      { freq: 1046.5, at: 0.39, duration: 0.3 },
      { freq: 783.99, at: 0.74, duration: 0.11 },
      { freq: 1046.5, at: 0.86, duration: 0.11 },
      { freq: 1318.51, at: 0.98, duration: 0.56, gain: 0.2 },
    ];
    for (const note of melody) {
      this.tone({
        freq: note.freq,
        type: 'triangle',
        duration: note.duration,
        gain: note.gain ?? 0.17,
        delay: note.at,
        attack: 0.012,
      });
      this.tone({
        freq: note.freq * 2,
        type: 'sine',
        duration: note.duration * 0.85,
        gain: 0.045,
        delay: note.at,
        attack: 0.01,
      });
    }
    // Warm closing chord underneath the final note.
    [261.63, 329.63, 392.0].forEach((freq, index) => {
      this.tone({
        freq,
        type: 'sine',
        duration: 0.72,
        gain: 0.065,
        delay: 0.98 + index * 0.01,
        attack: 0.04,
      });
    });
  }

  /** Applause burst made from dozens of tiny synthesized claps. */
  applause(): void {
    const audio = this.prepare();
    if (!audio) return;
    const { ctx, master } = audio;
    const duration = 2.4;
    const frameCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Crowd claps.
    for (let c = 0; c < 110; c++) {
      const start = Math.floor((0.04 + Math.random() * 0.86 * duration) * ctx.sampleRate);
      const len = Math.floor(ctx.sampleRate * (0.018 + Math.random() * 0.03));
      const amp = 0.35 + Math.random() * 0.65;
      for (let j = 0; j < len && start + j < frameCount; j++) {
        const t = j / ctx.sampleRate;
        data[start + j] += (Math.random() * 2 - 1) * Math.exp(-t / 0.009) * amp;
      }
    }
    // Soft crowd wash.
    for (let i = 0; i < frameCount; i++) {
      const t = i / ctx.sampleRate;
      const env = Math.min(1, t / 0.12) * Math.max(0, 1 - t / duration);
      data[i] += (Math.random() * 2 - 1) * 0.12 * env;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1250;
    band.Q.value = 0.55;

    const high = ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 420;

    const gain = ctx.createGain();
    const start = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.32, start + 0.08);
    gain.gain.setValueAtTime(0.32, start + duration - 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    source.connect(band);
    band.connect(high);
    high.connect(gain);
    gain.connect(master);
    source.start(start);
    source.stop(start + duration + 0.05);
  }

  victory(): void {
    this.fanfare();
    this.applause();
  }
}

export const sfx = new SfxEngine();
