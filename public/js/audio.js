// Tiny WebAudio synth for feedback sounds. No audio files to download.
export class SoundKit {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  ensure() {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    } catch {
      return null;
    }
  }

  tone(freq, duration, options = {}) {
    const ctx = this.ensure();
    if (!ctx) return;
    const {
      type = 'square',
      gain = 0.035,
      slideTo = null,
      delay = 0,
    } = options;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  play(name) {
    if (!this.enabled) return;
    switch (name) {
      case 'click':
        this.tone(520, 0.05, { type: 'triangle', gain: 0.025 });
        break;
      case 'move':
        this.tone(220, 0.08, { type: 'square', gain: 0.025, slideTo: 330 });
        break;
      case 'turn':
        this.tone(300, 0.07, { type: 'triangle', gain: 0.02, slideTo: 240 });
        break;
      case 'zap':
        this.tone(1100, 0.22, { type: 'sawtooth', gain: 0.035, slideTo: 140 });
        break;
      case 'core':
        this.tone(523.25, 0.1, { type: 'triangle', gain: 0.045 });
        this.tone(659.25, 0.1, { type: 'triangle', gain: 0.045, delay: 0.08 });
        this.tone(783.99, 0.18, { type: 'triangle', gain: 0.05, delay: 0.16 });
        break;
      case 'open':
        this.tone(440, 0.09, { type: 'triangle', gain: 0.04 });
        this.tone(660, 0.14, { type: 'triangle', gain: 0.04, delay: 0.08 });
        break;
      case 'correct':
        this.tone(660, 0.1, { type: 'sine', gain: 0.045 });
        this.tone(880, 0.18, { type: 'sine', gain: 0.05, delay: 0.09 });
        break;
      case 'wrong':
        this.tone(190, 0.14, { type: 'sawtooth', gain: 0.03, slideTo: 120 });
        break;
      case 'crash':
        this.tone(160, 0.24, { type: 'sawtooth', gain: 0.04, slideTo: 70 });
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
          this.tone(freq, 0.16, { type: 'triangle', gain: 0.05, delay: index * 0.11 });
        });
        break;
      default:
        break;
    }
  }
}
