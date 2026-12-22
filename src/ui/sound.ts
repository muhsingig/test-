/** Open air, distant wind, one soft tone when a shadow resolves. All synthesised, off until asked for. */
export class Air {
  private c: AudioContext | null = null; private out!: GainNode; private wind!: BiquadFilterNode; on = false; private n = 0;
  toggle(): boolean {
    this.on = !this.on;
    if (this.on && !this.c) this.build();
    if (this.c) { void this.c.resume(); this.out.gain.cancelScheduledValues(0); this.out.gain.setTargetAtTime(this.on ? 0.5 : 0, this.c.currentTime, 0.6); }
    return this.on;
  }
  private build(): void {
    const c = (this.c = new AudioContext()), len = c.sampleRate * 6, b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; for (let i = 0; i < len; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.05; d[i] = l * Math.min(1, i / 9000, (len - i) / 9000); } }
    const s = c.createBufferSource(); s.buffer = b; s.loop = true;
    this.wind = c.createBiquadFilter(); this.wind.type = 'bandpass'; this.wind.frequency.value = 320; this.wind.Q.value = 0.5;
    const lfo = c.createOscillator(), g = c.createGain(); lfo.frequency.value = 0.07; g.gain.value = 160; lfo.connect(g).connect(this.wind.frequency); lfo.start();
    this.out = c.createGain(); this.out.gain.value = 0; s.connect(this.wind).connect(this.out).connect(c.destination); s.start();
  }
  tone(): void {
    if (!this.on || !this.c) return; const c = this.c, t = c.currentTime, f = [196, 220, 261.6, 293.7, 329.6][this.n++ % 5]!;
    for (const [k, a] of [[1, 0.09], [2.01, 0.025], [3.98, 0.008]] as const) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.12); g.gain.exponentialRampToValueAtTime(1e-4, t + 4.2 / k); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 4.4); }
  }
  hush(): void { if (this.c) void this.c.suspend(); }
}
