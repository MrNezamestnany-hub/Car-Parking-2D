import type { GameScreen, HornStyle, TrackConfig } from './types';

const OST: { menu: TrackConfig; levely: TrackConfig[] } = {
  menu: {
    tempo: 260,
    typ: 'sine',
    harmonieTyp: 'triangle',
    hlasitost: 0.032,
    noty: [220, 277.18, 329.63, 369.99, 329.63, 277.18, 246.94, 293.66],
  },
  levely: [
    // 1. Shopping Plaza — warm modern lo-fi lounge groove
    {
      tempo: 225,
      typ: 'sine',
      harmonieTyp: 'triangle',
      hlasitost: 0.042,
      noty: [220, 261.63, 329.63, 293.66, 220, 261.63, 392.0, 329.63],
    },
    // 2. Underground Garage — sleek deep-house bass & keys
    {
      tempo: 205,
      typ: 'triangle',
      harmonieTyp: 'sine',
      hlasitost: 0.036,
      noty: [146.83, 174.61, 220, 196, 146.83, 164.81, 220, 261.63],
    },
    // 3. Night Rain — nocturnal Rhodes neo-soul chords
    {
      tempo: 245,
      typ: 'sine',
      harmonieTyp: 'sine',
      hlasitost: 0.042,
      noty: [261.63, 311.13, 392.0, 466.16, 349.23, 392.0, 311.13, 261.63],
    },
    // 4. Snow Yard — crystalline winter ambient keys
    {
      tempo: 225,
      typ: 'sine',
      harmonieTyp: 'triangle',
      hlasitost: 0.04,
      noty: [329.63, 392.0, 493.88, 523.25, 392.0, 440.0, 329.63, 293.66],
    },
    // 5. Construction — tight modern minimal pulse
    {
      tempo: 185,
      typ: 'triangle',
      harmonieTyp: 'sine',
      hlasitost: 0.034,
      noty: [164.81, 164.81, 220, 246.94, 196, 185, 164.81, 146.83],
    },
    // 6. Busy Street — warm golden-hour electric piano
    {
      tempo: 195,
      typ: 'sine',
      harmonieTyp: 'triangle',
      hlasitost: 0.04,
      noty: [196, 233.08, 293.66, 261.63, 220, 196, 174.61, 196],
    },
    // 7. Grand Parking House — clean driving synth arpeggio
    {
      tempo: 180,
      typ: 'triangle',
      harmonieTyp: 'sine',
      hlasitost: 0.034,
      noty: [146.83, 220, 293.66, 329.63, 261.63, 220, 196, 246.94],
    },
    // 8. Master Finale — atmospheric cinematic pulse
    {
      tempo: 170,
      typ: 'triangle',
      harmonieTyp: 'sine',
      hlasitost: 0.034,
      noty: [130.81, 220, 164.81, 246.94, 146.83, 293.66, 130.81, 261.63],
    },
    // 9. Night Harbor — deep coastal chillwave
    {
      tempo: 200,
      typ: 'sine',
      harmonieTyp: 'triangle',
      hlasitost: 0.038,
      noty: [130.81, 155.56, 196, 261.63, 174.61, 233.08, 196, 155.56],
    },
    // 10. BONUS Golden Arena — bright celebratory electric keys
    {
      tempo: 185,
      typ: 'triangle',
      harmonieTyp: 'sine',
      hlasitost: 0.04,
      noty: [261.63, 329.63, 392.0, 523.25, 392.0, 440.0, 523.25, 659.25],
    },
    // 11. Shopping Boulevard — breezy city cruise
    {
      tempo: 195,
      typ: 'sine',
      harmonieTyp: 'triangle',
      hlasitost: 0.038,
      noty: [246.94, 293.66, 369.99, 329.63, 293.66, 246.94, 220.0, 293.66],
    },
    // 12. Roundabout — hypnotic sunset groove
    {
      tempo: 188,
      typ: 'triangle',
      harmonieTyp: 'sine',
      hlasitost: 0.036,
      noty: [220.0, 261.63, 329.63, 392.0, 349.23, 329.63, 293.66, 261.63],
    },
    // 13. Highway Rest Stop — sleek nocturnal rain drive
    {
      tempo: 190,
      typ: 'sine',
      harmonieTyp: 'sine',
      hlasitost: 0.042,
      noty: [196.0, 233.08, 293.66, 349.23, 311.13, 293.66, 233.08, 261.63],
    },
    // 14. Mega Parking — upbeat modern synth lounge
    {
      tempo: 176,
      typ: 'triangle',
      harmonieTyp: 'sine',
      hlasitost: 0.036,
      noty: [164.81, 246.94, 329.63, 392.0, 329.63, 293.66, 369.99, 440.0],
    },
    // 15. Crosswalk & Lights — relaxed urban lo-fi
    {
      tempo: 205,
      typ: 'sine',
      harmonieTyp: 'triangle',
      hlasitost: 0.04,
      noty: [220.0, 261.63, 329.63, 349.23, 329.63, 293.66, 246.94, 261.63],
    },
    // 16. Oil Slick Arena — sleek modern deep groove
    {
      tempo: 172,
      typ: 'triangle',
      harmonieTyp: 'sine',
      hlasitost: 0.036,
      noty: [146.83, 196.0, 261.63, 293.66, 261.63, 220.0, 196.0, 246.94],
    },
  ],
};

export class GameAudio {
  private audioCtx: AudioContext | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private hudbaTimer: number | null = null;
  private aktivniTrack = '';
  private krok = 0;
  private posledniTroubeni = 0;
  private lastSensorBeep = 0;
  private welcomePlayed = false;

  // Continuous engine & tire screech nodes
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private screechSource: AudioBufferSourceNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;

  public hudbaZapnuta = true;
  public musicVolume = 0.7;
  public sfxVolume = 0.85;

  public isAudioReady(): boolean {
    return Boolean(this.audioCtx && this.audioCtx.state === 'running');
  }

  public zajistiAudio(): void {
    try {
      if (!this.audioCtx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtor) return;
        this.audioCtx = new AudioCtor();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      this.ensureContinuousNodes();
    } catch {
      // Ignore audio errors in restricted sandboxes
    }
  }

  private ensureContinuousNodes(): void {
    if (!this.audioCtx) return;

    if (!this.masterFilter) {
      try {
        const mf = this.audioCtx.createBiquadFilter();
        mf.type = 'lowpass';
        mf.frequency.value = 2600;
        mf.Q.value = 0.6;
        mf.connect(this.audioCtx.destination);
        this.masterFilter = mf;
      } catch {
        // Ignore
      }
    }

    if (!this.noiseBuffer) {
      try {
        const len = Math.floor(this.audioCtx.sampleRate * 0.4);
        const buf = this.audioCtx.createBuffer(1, len, this.audioCtx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          d[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      } catch {
        // Ignore
      }
    }

    if (!this.engineOsc) {
      try {
        const osc = this.audioCtx.createOscillator();
        const sub = this.audioCtx.createOscillator();
        const filter = this.audioCtx.createBiquadFilter();
        const gain = this.audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 54;
        sub.type = 'sine';
        sub.frequency.value = 27;
        filter.type = 'lowpass';
        filter.frequency.value = 160;
        filter.Q.value = 1.1;
        gain.gain.value = 0;
        osc.connect(filter);
        sub.connect(filter);
        filter.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start();
        sub.start();
        this.engineOsc = osc;
        this.engineSubOsc = sub;
        this.engineFilter = filter;
        this.engineGain = gain;
      } catch {
        // Ignore
      }
    }

    if (!this.screechSource) {
      try {
        const bufferSize = this.audioCtx.sampleRate * 2;
        const buffer = this.audioCtx.createBuffer(
          1,
          bufferSize,
          this.audioCtx.sampleRate
        );
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const src = this.audioCtx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;

        const filter = this.audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1480;
        filter.Q.value = 3.2;

        const gain = this.audioCtx.createGain();
        gain.gain.value = 0;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.audioCtx.destination);
        src.start();
        this.screechSource = src;
        this.screechFilter = filter;
        this.screechGain = gain;
      } catch {
        // Ignore
      }
    }
  }

  public updateDriveAudio(
    active: boolean,
    speedAbs: number,
    isDrifting: boolean,
    isSnow: boolean
  ): void {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    const now = this.audioCtx.currentTime;

    if (this.engineOsc && this.engineGain && this.engineFilter) {
      if (!active || this.sfxVolume <= 0.01) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      } else {
        const norm = Math.min(1, speedAbs / 8.5);
        const freq = 52 + norm * 108;
        this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
        this.engineSubOsc?.frequency.setTargetAtTime(freq * 0.5, now, 0.06);
        this.engineFilter.frequency.setTargetAtTime(145 + norm * 360, now, 0.08);
        this.engineGain.gain.setTargetAtTime(
          (0.01 + norm * 0.022) * this.sfxVolume,
          now,
          0.08
        );
      }
    }

    if (this.screechGain && this.screechFilter) {
      if (!active || !isDrifting || this.sfxVolume <= 0.01) {
        this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      } else {
        this.screechFilter.frequency.setTargetAtTime(
          isSnow ? 820 : 1480,
          now,
          0.05
        );
        const intensity = Math.min(1, speedAbs / 5);
        this.screechGain.gain.setTargetAtTime(
          (isSnow ? 0.014 : 0.02) * intensity * this.sfxVolume,
          now,
          0.05
        );
      }
    }
  }

  public updateSensorBeep(maxProx: number): void {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    if (maxProx < 0.34 || this.sfxVolume <= 0.01) return;

    const nowMs = performance.now();
    const interval = maxProx > 0.85 ? 115 : maxProx > 0.65 ? 230 : 410;
    if (nowMs - this.lastSensorBeep < interval) return;
    this.lastSensorBeep = nowMs;

    const freq = maxProx > 0.85 ? 1320 : 980;
    this.playWarmTone(freq, 0.055, 'sine', 0.024 * this.sfxVolume, true, 0.006);
  }

  private playWarmTone(
    freq: number,
    delka: number,
    typ: OscillatorType,
    hlasitost: number,
    isSfx = false,
    attack = 0.014
  ): void {
    try {
      if (!this.audioCtx || this.audioCtx.state !== 'running') return;
      if (!isSfx && (!this.hudbaZapnuta || this.musicVolume <= 0.01)) return;
      const vol = isSfx
        ? hlasitost * (this.sfxVolume > 0 ? 1 : 0)
        : hlasitost * this.musicVolume;
      if (vol <= 0.0005) return;

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = typ;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + Math.min(attack, delka * 0.35));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + delka);
      osc.connect(gain);
      gain.connect(this.masterFilter ?? this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + delka + 0.03);
    } catch {
      // Ignore
    }
  }

  public zahrajTon(
    freq: number,
    delka: number,
    typ: OscillatorType,
    hlasitost: number,
    isSfx = false
  ): void {
    this.playWarmTone(freq, delka, typ, hlasitost, isSfx);
  }

  public zatrub(style: HornStyle = 'classic'): boolean {
    const ted = performance.now();
    if (ted - this.posledniTroubeni < 230) return false;
    this.posledniTroubeni = ted;
    this.zajistiAudio();
    const s = this.sfxVolume;
    if (s <= 0.01) return true;

    if (style === 'airhorn') {
      this.playWarmTone(523.25, 0.24, 'triangle', 0.065 * s, true, 0.01);
      this.playWarmTone(659.25, 0.24, 'triangle', 0.055 * s, true, 0.01);
      this.playWarmTone(783.99, 0.24, 'sine', 0.04 * s, true, 0.01);
    } else if (style === 'retro') {
      this.playWarmTone(340, 0.13, 'triangle', 0.055 * s, true, 0.008);
      window.setTimeout(() => {
        this.playWarmTone(420, 0.13, 'triangle', 0.048 * s, true, 0.008);
      }, 90);
    } else if (style === 'truck') {
      this.playWarmTone(146.83, 0.32, 'sawtooth', 0.042 * s, true, 0.018);
      this.playWarmTone(185.0, 0.32, 'triangle', 0.048 * s, true, 0.018);
    } else {
      // Realistic modern dual-tone car horn (F4 + A4 filtered)
      this.playWarmTone(349.23, 0.18, 'triangle', 0.055 * s, true, 0.012);
      this.playWarmTone(440.0, 0.18, 'sawtooth', 0.025 * s, true, 0.012);
    }
    return true;
  }

  public hrajNaraz(): void {
    this.playWarmTone(118, 0.13, 'triangle', 0.075 * this.sfxVolume, true, 0.004);
    this.playWarmTone(74, 0.16, 'sine', 0.08 * this.sfxVolume, true, 0.004);
  }

  public hrajKuzel(): void {
    this.playWarmTone(260, 0.075, 'triangle', 0.038 * this.sfxVolume, true, 0.005);
  }

  public hrajMinci(): void {
    this.playWarmTone(880, 0.11, 'sine', 0.045 * this.sfxVolume, true, 0.006);
    window.setTimeout(() => {
      this.playWarmTone(1318.5, 0.19, 'sine', 0.04 * this.sfxVolume, true, 0.008);
    }, 52);
  }

  public hrajZaparkovano(): void {
    const s = this.sfxVolume;
    this.playWarmTone(261.63, 0.45, 'sine', 0.042 * s, true, 0.02);
    this.playWarmTone(523.25, 0.22, 'sine', 0.048 * s, true, 0.012);
    window.setTimeout(() => {
      this.playWarmTone(659.25, 0.28, 'sine', 0.05 * s, true, 0.012);
    }, 90);
    window.setTimeout(() => {
      this.playWarmTone(783.99, 0.48, 'triangle', 0.046 * s, true, 0.018);
      this.playWarmTone(987.77, 0.52, 'sine', 0.03 * s, true, 0.022);
    }, 185);
  }

  public hrajAchievement(): void {
    const s = this.sfxVolume;
    window.setTimeout(() => {
      this.playWarmTone(587.33, 0.2, 'sine', 0.045 * s, true, 0.015);
      this.playWarmTone(880, 0.34, 'sine', 0.042 * s, true, 0.018);
    }, 260);
  }

  public hrajProhra(): void {
    const s = this.sfxVolume;
    this.playWarmTone(220, 0.22, 'triangle', 0.05 * s, true, 0.012);
    window.setTimeout(() => {
      this.playWarmTone(174.61, 0.36, 'sine', 0.055 * s, true, 0.015);
    }, 145);
  }

  public hrajCheckpoint(): void {
    const s = this.sfxVolume;
    this.playWarmTone(523.25, 0.14, 'sine', 0.046 * s, true, 0.008);
    window.setTimeout(() => {
      this.playWarmTone(783.99, 0.22, 'sine', 0.044 * s, true, 0.01);
    }, 65);
  }

  public hrajBump(): void {
    this.playWarmTone(88, 0.1, 'sine', 0.08 * this.sfxVolume, true, 0.004);
  }

  public hrajNpcHorn(): void {
    const s = this.sfxVolume;
    this.playWarmTone(329.63, 0.15, 'triangle', 0.032 * s, true, 0.012);
    this.playWarmTone(415.3, 0.15, 'sine', 0.022 * s, true, 0.012);
  }

  private lastSirenPulse = 0;
  private sirenHigh = false;
  public tickSiren(active: boolean): void {
    if (!active || !this.audioCtx || this.audioCtx.state !== 'running') return;
    if (this.sfxVolume <= 0.01) return;
    const now = performance.now();
    if (now - this.lastSirenPulse < 380) return;
    this.lastSirenPulse = now;
    this.sirenHigh = !this.sirenHigh;
    const freq = this.sirenHigh ? 780 : 590;
    this.playWarmTone(freq, 0.34, 'triangle', 0.022 * this.sfxVolume, true, 0.035);
  }

  private lastReverseBeep = 0;
  public tickReverseBeep(active: boolean): void {
    if (!active || !this.audioCtx || this.audioCtx.state !== 'running') return;
    if (this.sfxVolume <= 0.01) return;
    const now = performance.now();
    if (now - this.lastReverseBeep < 680) return;
    this.lastReverseBeep = now;
    this.playWarmTone(1120, 0.12, 'sine', 0.018 * this.sfxVolume, true, 0.008);
  }

  // --- MODERN TACTILE UI SOUND EFFECTS & ONCE-ONLY WELCOME JINGLE ---

  private lastUiHover = 0;

  public hrajUiClick(): void {
    this.zajistiAudio();
    const s = this.sfxVolume;
    if (s <= 0.01) return;
    this.playWarmTone(420, 0.04, 'sine', 0.028 * s, true, 0.004);
    window.setTimeout(() => {
      this.playWarmTone(620, 0.04, 'sine', 0.016 * s, true, 0.004);
    }, 12);
  }

  public hrajUiHover(): void {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    const s = this.sfxVolume;
    if (s <= 0.01) return;
    const now = performance.now();
    if (now - this.lastUiHover < 85) return;
    this.lastUiHover = now;
    this.playWarmTone(720, 0.022, 'sine', 0.006 * s, true, 0.003);
  }

  public hrajUiOpen(): void {
    this.zajistiAudio();
    const s = this.sfxVolume;
    if (s <= 0.01) return;
    this.playWarmTone(329.63, 0.11, 'sine', 0.024 * s, true, 0.012);
    window.setTimeout(() => {
      this.playWarmTone(493.88, 0.14, 'sine', 0.022 * s, true, 0.012);
    }, 32);
  }

  public hrajUiClose(): void {
    this.zajistiAudio();
    const s = this.sfxVolume;
    if (s <= 0.01) return;
    this.playWarmTone(440, 0.08, 'sine', 0.02 * s, true, 0.01);
    window.setTimeout(() => {
      this.playWarmTone(293.66, 0.12, 'sine', 0.018 * s, true, 0.01);
    }, 28);
  }

  public hrajUiToggle(on: boolean): void {
    this.zajistiAudio();
    const s = this.sfxVolume;
    if (s <= 0.01) return;
    if (on) {
      this.playWarmTone(440, 0.055, 'sine', 0.024 * s, true, 0.006);
      window.setTimeout(() => {
        this.playWarmTone(659.25, 0.085, 'sine', 0.022 * s, true, 0.008);
      }, 26);
    } else {
      this.playWarmTone(523.25, 0.055, 'sine', 0.022 * s, true, 0.006);
      window.setTimeout(() => {
        this.playWarmTone(349.23, 0.085, 'sine', 0.02 * s, true, 0.008);
      }, 26);
    }
  }

  public hrajUiStart(): void {
    this.zajistiAudio();
    const s = this.sfxVolume;
    if (s <= 0.01) return;
    // Sleek modern vehicle-ready startup chord
    this.playWarmTone(130.81, 0.36, 'triangle', 0.036 * s, true, 0.02);
    this.playWarmTone(261.63, 0.34, 'sine', 0.032 * s, true, 0.022);
    window.setTimeout(() => {
      this.playWarmTone(392.0, 0.38, 'sine', 0.03 * s, true, 0.02);
    }, 65);
    window.setTimeout(() => {
      this.playWarmTone(523.25, 0.52, 'sine', 0.034 * s, true, 0.025);
    }, 135);
  }

  public hrajUiError(): void {
    this.zajistiAudio();
    const s = this.sfxVolume;
    if (s <= 0.01) return;
    this.playWarmTone(210, 0.085, 'triangle', 0.03 * s, true, 0.008);
    window.setTimeout(() => {
      this.playWarmTone(165, 0.12, 'sine', 0.03 * s, true, 0.008);
    }, 70);
  }

  public hrajUiBuy(): void {
    this.zajistiAudio();
    const s = this.sfxVolume;
    if (s <= 0.01) return;
    this.playWarmTone(523.25, 0.11, 'sine', 0.032 * s, true, 0.008);
    window.setTimeout(() => {
      this.playWarmTone(783.99, 0.16, 'sine', 0.032 * s, true, 0.01);
    }, 55);
    window.setTimeout(() => {
      this.playWarmTone(1046.5, 0.28, 'sine', 0.028 * s, true, 0.012);
    }, 115);
  }

  public hrajUiReset(): void {
    this.zajistiAudio();
    const s = this.sfxVolume;
    if (s <= 0.01) return;
    const notes = [392.0, 329.63, 261.63, 196.0];
    notes.forEach((f, i) => {
      window.setTimeout(() => {
        this.playWarmTone(f, 0.22, 'sine', 0.032 * s, true, 0.015);
      }, i * 75);
    });
  }

  /**
   * Plays a lush, modern welcome jingle once automatically when entering the app.
   * Returns true if playback was actually triggered (AudioContext running).
   */
  public hrajZnelkuOnce(christmas: boolean): boolean {
    if (this.welcomePlayed) return true;
    this.zajistiAudio();
    if (!this.hudbaZapnuta || this.sfxVolume <= 0.01) {
      this.welcomePlayed = true;
      return true;
    }
    if (!this.audioCtx || this.audioCtx.state !== 'running') {
      return false;
    }
    this.welcomePlayed = true;
    const s = this.sfxVolume;

    if (christmas) {
      // Warm modern winter chime chord progression (no harsh retro beeps)
      const pad = [
        { f: 261.63, t: 0, d: 1.4 },
        { f: 329.63, t: 0, d: 1.4 },
        { f: 392.0, t: 0, d: 1.4 },
        { f: 493.88, t: 0, d: 1.4 },
      ];
      for (const p of pad) {
        window.setTimeout(() => {
          this.playWarmTone(p.f, p.d, 'sine', 0.024 * s, true, 0.14);
        }, p.t);
      }
      const motif = [
        { f: 659.25, t: 60, d: 0.45 },
        { f: 783.99, t: 290, d: 0.45 },
        { f: 987.77, t: 540, d: 0.55 },
        { f: 1046.5, t: 820, d: 0.95 },
      ];
      for (const m of motif) {
        window.setTimeout(() => {
          this.playWarmTone(m.f, m.d, 'sine', 0.032 * s, true, 0.03);
          this.playWarmTone(m.f * 0.5, m.d * 0.9, 'triangle', 0.014 * s, true, 0.04);
        }, m.t);
      }
    } else {
      // Sleek modern automotive startup chord swell
      const chord = [
        { f: 146.83, t: 0, d: 1.25 },
        { f: 220.0, t: 40, d: 1.2 },
        { f: 329.63, t: 100, d: 1.15 },
        { f: 440.0, t: 200, d: 1.05 },
        { f: 659.25, t: 360, d: 0.95 },
      ];
      for (const c of chord) {
        window.setTimeout(() => {
          this.playWarmTone(c.f, c.d, 'sine', 0.03 * s, true, 0.08);
        }, c.t);
      }
    }
    return true;
  }

  public nastavOST(obrazovka: GameScreen, levelIndex: number): void {
    const isMenu = obrazovka !== 'hra';
    const idx = levelIndex % OST.levely.length;
    const id = isMenu ? 'menu' : `level-${idx + 1}`;
    const data = isMenu ? OST.menu : OST.levely[idx];

    if (this.aktivniTrack === id && this.hudbaTimer !== null) return;
    this.aktivniTrack = id;
    this.krok = 0;

    if (this.hudbaTimer !== null) {
      window.clearInterval(this.hudbaTimer);
      this.hudbaTimer = null;
    }

    const isMajorMood = !isMenu && (idx === 0 || idx === 3 || idx === 9 || idx === 10);
    const barShifts = isMenu
      ? [1, 1.12246, 0.8909, 0.94387]
      : isMajorMood
        ? [1, 0.8909, 1.12246, 0.74915]
        : [1, 0.7937, 0.8909, 1.12246];

    this.hudbaTimer = window.setInterval(() => {
      if (!this.hudbaZapnuta || this.musicVolume <= 0.01) return;
      const totalStep = this.krok % 32;
      const bar = Math.floor(totalStep / 8);
      const step = totalStep % 8;
      const shift = barShifts[bar];

      const noteIdx =
        bar === 0
          ? step
          : bar === 1
            ? step === 6
              ? 7
              : step === 7
                ? 5
                : step
            : bar === 2
              ? 7 - step
              : step === 3
                ? 4
                : step === 6
                  ? 2
                  : step;

      const baseFreq = data.noty[noteIdx % data.noty.length] * shift;

      const isRest =
        (bar === 1 && step === 7) || (bar === 3 && step === 6 && isMenu);
      if (!isRest) {
        const noteLen = step === 7 ? 0.52 : bar === 2 ? 0.28 : 0.36;
        const dyn = step === 0 ? 1.08 : step % 2 === 1 ? 0.72 : 0.9;
        this.playWarmTone(baseFreq, noteLen, data.typ, data.hlasitost * dyn, false, 0.025);
      }

      // Lush warm pad chord at start of every bar
      if (step === 0) {
        const root = Math.max(110, data.noty[0] * shift);
        const third = isMajorMood ? 1.2599 : 1.1892;
        const fifth = 1.4983;
        const padVol = data.hlasitost * (isMenu ? 0.32 : 0.24);
        this.playWarmTone(root * 0.5, 1.45, 'sine', padVol, false, 0.14);
        this.playWarmTone(root * third, 1.35, 'sine', padVol * 0.55, false, 0.14);
        this.playWarmTone(root * fifth, 1.35, 'triangle', padVol * 0.35, false, 0.16);
      }

      // Gentle electric-piano shimmer harmony
      const playHarmony =
        (bar === 0 && step === 4) ||
        (bar === 1 && (step === 2 || step === 6)) ||
        (bar === 2 && step % 2 === 0) ||
        (bar === 3 && (step === 0 || step === 3 || step === 5));
      if (playHarmony && !isRest) {
        const chordMult = isMajorMood ? 1.2599 : 1.4983;
        this.playWarmTone(
          baseFreq * chordMult,
          0.26,
          data.harmonieTyp,
          data.hlasitost * 0.24,
          false,
          0.02
        );
      }

      // Warm sub-bass & soft brushed percussion during gameplay
      if (!isMenu) {
        const bassRoot = Math.max(55, data.noty[0] * shift * 0.5);
        if (step === 0 || step === 4 || (bar >= 2 && step === 6)) {
          const bassMult =
            step === 6 ? 1.12246 : step === 4 && bar === 3 ? 1.4983 : 1;
          this.playWarmTone(
            bassRoot * bassMult,
            0.38,
            'sine',
            data.hlasitost * 0.78,
            false,
            0.018
          );
        }

        const kickHit =
          step === 0 ||
          step === 4 ||
          (bar === 1 && step === 6) ||
          (bar === 3 && (step === 3 || step === 6));
        if (kickHit) {
          this.playKick(data.hlasitost * (step === 0 ? 1.1 : 0.86));
        }

        if (step % 2 === 1 || (bar === 3 && step >= 6)) {
          this.playHiHat(data.hlasitost * (bar === 2 ? 0.45 : 0.34));
        }
      }

      this.krok = (this.krok + 1) % 32;
    }, data.tempo);
  }

  private playKick(vol: number): void {
    try {
      if (!this.audioCtx || this.audioCtx.state !== 'running') return;
      const v = vol * this.musicVolume;
      if (v <= 0.001) return;
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(102, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
      gain.gain.setValueAtTime(v, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {
      // Ignore
    }
  }

  private playHiHat(vol: number): void {
    try {
      if (
        !this.audioCtx ||
        this.audioCtx.state !== 'running' ||
        !this.noiseBuffer
      )
        return;
      const v = vol * this.musicVolume;
      if (v <= 0.001) return;
      const now = this.audioCtx.currentTime;
      const src = this.audioCtx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6800;
      const gain = this.audioCtx.createGain();
      gain.gain.setValueAtTime(v * 0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.036);
      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.audioCtx.destination);
      src.start(now);
      src.stop(now + 0.045);
    } catch {
      // Ignore
    }
  }

  public hrajPedestrianHit(): void {
    try {
      this.zajistiAudio();
      if (!this.audioCtx || this.audioCtx.state !== 'running') return;
      const now = this.audioCtx.currentTime;
      const sfx = this.sfxVolume;
      if (sfx <= 0.001) return;

      // Low body thud
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
      gain.gain.setValueAtTime(0.24 * sfx, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.22);

      // Brief startled downward pitch yelp
      const yelp = this.audioCtx.createOscillator();
      const yGain = this.audioCtx.createGain();
      yelp.type = 'triangle';
      yelp.frequency.setValueAtTime(340, now + 0.02);
      yelp.frequency.exponentialRampToValueAtTime(155, now + 0.22);
      yGain.gain.setValueAtTime(0.08 * sfx, now + 0.02);
      yGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      yelp.connect(yGain);
      yGain.connect(this.audioCtx.destination);
      yelp.start(now + 0.02);
      yelp.stop(now + 0.26);
    } catch {
      // Ignore
    }
  }

  public toggleMusic(): boolean {
    this.hudbaZapnuta = !this.hudbaZapnuta;
    return this.hudbaZapnuta;
  }

  public destroy(): void {
    if (this.hudbaTimer !== null) {
      window.clearInterval(this.hudbaTimer);
      this.hudbaTimer = null;
    }
    this.aktivniTrack = '';
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.screechSource?.stop();
    } catch {
      // Ignore
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.screechSource = null;
    this.masterFilter = null;
    this.noiseBuffer = null;
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
