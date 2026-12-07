// Every sound is synthesized with WebAudio: whistle, kicks, crowd swell, UI ticks.
export class StadiumAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
  }

  ensure() {
    if (this.ctx || this.muted) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.startCrowdBed();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.muted ? this.ctx.suspend() : this.ctx.resume();
    return this.muted;
  }

  noiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // brown-ish rumble reads as a crowd bed
      data[i] = last * 2.4;
    }
    return buf;
  }

  startCrowdBed() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(3);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 520;
    filter.Q.value = 0.45;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.035;
    src.connect(filter).connect(this.crowdGain).connect(this.ctx.destination);
    src.start();
  }

  crowdSwell(strength = 1) {
    if (!this.ctx || !this.crowdGain) return;
    const t = this.ctx.currentTime;
    const g = this.crowdGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.035 + 0.16 * strength, t + 0.18);
    g.exponentialRampToValueAtTime(0.04, t + 2.6);
  }

  tone(freq, dur, type = "sine", gain = 0.12, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  kick(power = 0.5) {
    this.tone(120 + power * 60, 0.13, "sine", 0.16 + power * 0.14, 46);
  }

  whistle(blasts = 1) {
    if (!this.ctx) return;
    for (let i = 0; i < blasts; i++) {
      const t = this.ctx.currentTime + i * 0.34;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.value = 2350;
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 38;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain).connect(osc.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.03);
      g.gain.setValueAtTime(0.045, t + (blasts > 1 ? 0.2 : 0.42));
      g.gain.exponentialRampToValueAtTime(0.0001, t + (blasts > 1 ? 0.26 : 0.5));
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t); lfo.start(t);
      osc.stop(t + 0.55); lfo.stop(t + 0.55);
    }
  }

  post() { this.tone(1180, 0.35, "triangle", 0.1, 940); }
  tackle() { this.tone(180, 0.1, "triangle", 0.1, 80); }
  uiTick() { this.tone(760, 0.06, "triangle", 0.06); }
  goalHorn() {
    this.tone(392, 0.9, "sawtooth", 0.05);
    this.tone(523, 0.9, "sawtooth", 0.05);
    this.tone(659, 1.1, "sawtooth", 0.045);
    this.crowdSwell(1);
  }
}
