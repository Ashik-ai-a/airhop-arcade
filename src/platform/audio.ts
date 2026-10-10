/** All sound is synthesised at runtime with Web Audio: no licensed music or
 *  sample packs, nothing to clear for copyright. */
export type Sfx = 'pass' | 'spark' | 'crash' | 'save' | 'goal' | 'good' | 'bad' | 'tick' | 'go' | 'tap' | 'unlock' | 'show' | 'record';

const NOTES: Record<string, number> = { C4: 261.6, D4: 293.7, E4: 329.6, G4: 392, A4: 440, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5 };

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  sound = true;
  music = true;
  volume = 0.7;

  /** Must be called from a user gesture (browser autoplay rules). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.connect(this.master);
    this.apply();
  }

  apply(): void {
    if (!this.master || !this.musicGain) return;
    this.master.gain.value = this.volume;
    this.musicGain.gain.value = this.music ? 0.12 : 0;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.25, when = 0, slideTo?: number): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  play(s: Sfx): void {
    if (!this.sound || !this.ctx) return;
    switch (s) {
      case 'pass': this.tone(NOTES.E5, 0.09, 'triangle', 0.18); break;
      case 'spark': this.tone(NOTES.A5, 0.07, 'sine', 0.2); this.tone(NOTES.C6, 0.1, 'sine', 0.18, 0.05); break;
      case 'crash': this.tone(220, 0.45, 'sawtooth', 0.22, 0, 60); break;
      case 'save': this.tone(NOTES.C5, 0.08, 'square', 0.12); this.tone(NOTES.G5, 0.16, 'triangle', 0.2, 0.06); break;
      case 'goal': this.tone(300, 0.35, 'sawtooth', 0.16, 0, 120); break;
      case 'good': this.tone(NOTES.G5, 0.12, 'triangle', 0.2); break;
      case 'bad': this.tone(180, 0.25, 'square', 0.12, 0, 120); break;
      case 'tick': this.tone(NOTES.A4, 0.06, 'sine', 0.15); break;
      case 'go': this.tone(NOTES.A5, 0.18, 'triangle', 0.22); break;
      case 'tap': this.tone(NOTES.E5, 0.04, 'sine', 0.1); break;
      case 'show': this.tone(NOTES.D5, 0.14, 'triangle', 0.18); break;
      case 'unlock':
      case 'record':
        [NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C6].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, i * 0.08));
        break;
    }
  }

  /** Gentle generative pentatonic loop. */
  startMusic(): void {
    if (!this.ctx || this.musicTimer !== null) return;
    const scale = [NOTES.C4, NOTES.D4, NOTES.E4, NOTES.G4, NOTES.A4, NOTES.C5];
    let step = 0;
    const beat = () => {
      if (!this.ctx || !this.musicGain || !this.music) return;
      const t = this.ctx.currentTime;
      const f = scale[(step * 3 + (step >> 2)) % scale.length];
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = step % 8 === 0 ? f / 2 : f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      o.connect(g).connect(this.musicGain);
      o.start(t);
      o.stop(t + 0.35);
      step++;
    };
    this.musicTimer = window.setInterval(beat, 300);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}

export const audio = new AudioEngine();

export function haptic(ms = 15): void {
  try { navigator.vibrate?.(ms); } catch { /* unsupported */ }
}
