import { PickupKind, WeaponId } from './types';

class TacticalAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public playShoot(weaponId: WeaponId) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (weaponId === 'rifle') {
      this.noiseBurst(ctx, now, 0.08, 1800, 'bandpass', 0.14);
      this.tone(ctx, now, 'sawtooth', 210, 75, 0.075, 0.12);
    } else if (weaponId === 'shotgun') {
      this.noiseBurst(ctx, now, 0.18, 900, 'lowpass', 0.24);
      this.tone(ctx, now, 'triangle', 150, 42, 0.16, 0.2);
    } else if (weaponId === 'smg') {
      this.noiseBurst(ctx, now, 0.05, 2400, 'bandpass', 0.1);
      this.tone(ctx, now, 'square', 280, 110, 0.045, 0.08);
    } else if (weaponId === 'sniper') {
      this.noiseBurst(ctx, now, 0.22, 1400, 'highpass', 0.22);
      this.tone(ctx, now, 'sawtooth', 380, 55, 0.2, 0.22);
    } else if (weaponId === 'launcher') {
      this.noiseBurst(ctx, now, 0.18, 520, 'lowpass', 0.2);
      this.tone(ctx, now, 'sine', 160, 48, 0.22, 0.24);
    }
  }

  public playEnemyShoot() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'square', 190, 95, 0.05, 0.045);
  }

  public playHit(isKill: boolean) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (isKill) {
      this.tone(ctx, now, 'triangle', 520, 880, 0.07, 0.12);
    } else {
      this.tone(ctx, now, 'sine', 720, 460, 0.035, 0.06);
    }
  }

  public playPlayerHit() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sawtooth', 140, 55, 0.12, 0.16);
  }

  public playExplosion() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.noiseBurst(ctx, now, 0.42, 420, 'lowpass', 0.3);
    this.tone(ctx, now, 'sine', 110, 28, 0.36, 0.28);
  }

  public playReload(done: boolean) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (done) {
      this.tone(ctx, now, 'triangle', 540, 760, 0.06, 0.09);
    } else {
      this.tone(ctx, now, 'square', 320, 240, 0.05, 0.06);
    }
  }

  public playDash() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.noiseBurst(ctx, now, 0.12, 1100, 'bandpass', 0.1);
  }

  public playPickup(kind: PickupKind) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = kind === 'overdrive' ? 580 : 460;
    this.tone(ctx, now, 'sine', base, base * 1.45, 0.11, 0.11);
  }

  public playWaveStart() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'triangle', 330, 440, 0.14, 0.1);
    this.tone(ctx, now + 0.12, 'triangle', 440, 660, 0.18, 0.1);
  }

  private tone(
    ctx: AudioContext,
    startTime: number,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainVal: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(gainVal, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  private noiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    freq: number,
    filterType: BiquadFilterType,
    gainVal: number
  ) {
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, duration);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration);
  }
}

export const tacticalAudio = new TacticalAudio();
