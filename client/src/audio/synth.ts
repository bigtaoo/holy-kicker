import type { Cue } from './cues';

// Procedural placeholder voices: every cue is a few oscillators and filtered noise bursts,
// built on the fly (the approach of D:\daydayup's platform/audioSynth.ts). Zero files and zero
// licences, so the event-to-sound pipeline is real everywhere; recorded samples can replace a
// voice later without touching anything upstream. The temple flavour comes from wood blocks,
// bells and gongs (inharmonic partials with long decays).

/** Builds one voice at `t` into `out`; every helper returns when its part ends. */
export class Kit {
  end = 0;
  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
    private readonly noiseBuf: AudioBuffer,
    readonly t: number,
  ) {}

  /** A pitched note gliding to `to`, with a fast attack and an exponential decay. */
  tone(freq: number, dur: number, gain: number, o: { type?: OscillatorType; to?: number; at?: number; attack?: number } = {}): void {
    const t = this.t + (o.at ?? 0);
    const osc = this.ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const g = this.envelope(t, dur, gain, o.attack ?? 0.005);
    osc.connect(g);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** A filtered noise burst whose cutoff can sweep to `to`. */
  noise(dur: number, gain: number,
    o: { cut?: number; to?: number; type?: BiquadFilterType; q?: number; at?: number; attack?: number } = {}): void {
    const t = this.t + (o.at ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = o.type ?? 'lowpass';
    f.frequency.setValueAtTime(o.cut ?? 2000, t);
    if (o.to !== undefined) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    if (o.q !== undefined) f.Q.value = o.q;
    src.connect(f).connect(this.envelope(t, dur, gain, o.attack ?? 0.003));
    // a random slice of the shared buffer, so repeats do not sound identical
    src.start(t, Math.random() * Math.max(0, this.noiseBuf.duration - dur - 0.05), dur + 0.02);
  }

  /** A struck metal body: sine partials at `ratios` of `freq`, higher ones dying sooner. */
  metal(freq: number, ratios: readonly number[], dur: number, gain: number, at = 0): void {
    ratios.forEach((r, i) => this.tone(freq * r, dur / (1 + i * 0.6), gain / (1 + i * 0.8), { at, attack: 0.002 }));
  }

  private envelope(t: number, dur: number, gain: number, attack: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01));
    g.connect(this.out);
    this.end = Math.max(this.end, t + dur - this.t);
    return g;
  }
}

const BELL = [1, 2.76, 5.4, 8.93];
const GONG = [1, 1.52, 2.3, 3.1, 4.2];
const WOOD = [1, 2.6];

/** One function per cue; levels here are relative, the cue table sets the mix. */
export const VOICES: Record<Cue, (k: Kit) => void> = {
  kick: (k) => {
    k.tone(170, 0.14, 1, { to: 55 });
    k.noise(0.03, 0.5, { cut: 3000 });
  },
  thump: (k) => {
    k.tone(240, 0.08, 0.8, { to: 90 });
    k.noise(0.04, 0.5, { cut: 1500 });
  },
  swish: (k) => k.noise(0.18, 0.9, { type: 'bandpass', cut: 700, to: 3500, q: 1.5, attack: 0.04 }),
  woodfish: (k) => {
    k.metal(820, WOOD, 0.12, 1);
    k.noise(0.012, 0.4, { type: 'bandpass', cut: 2500, q: 2 });
  },
  // a small singing bowl, high and quiet
  zen: (k) => k.metal(1180, BELL, 1.1, 0.5),
  hurt: (k) => {
    k.tone(320, 0.16, 0.6, { type: 'square', to: 140 });
    k.noise(0.08, 0.5, { cut: 1800 });
  },
  // a heavy low thud as the blow lands, then the falling tone and the gong
  heroDown: (k) => {
    k.tone(80, 0.3, 1, { to: 34, attack: 0.005 });
    k.noise(0.12, 0.6, { cut: 400 });
    k.tone(440, 0.9, 0.7, { type: 'triangle', to: 110, at: 0.12 });
    k.metal(98, GONG, 1.6, 0.6, 0.1);
  },
  revive: (k) => [523, 659, 784, 1047].forEach((f, i) => k.tone(f, 0.25, 0.6, { type: 'triangle', at: i * 0.07 })),
  // a soft low lub-dub
  heartbeat: (k) => {
    k.tone(62, 0.13, 1, { to: 42, attack: 0.01 });
    k.tone(56, 0.15, 0.75, { to: 38, attack: 0.01, at: 0.17 });
  },
  hit: (k) => {
    k.noise(0.04, 0.7, { cut: 2200 });
    k.tone(300, 0.04, 0.4, { to: 180 });
  },
  crit: (k) => {
    k.noise(0.05, 0.7, { cut: 3000 });
    k.tone(1250, 0.08, 0.5, { type: 'triangle', to: 900 });
  },
  pop: (k) => {
    k.noise(0.12, 0.8, { cut: 1100, to: 300 });
    k.tone(520, 0.06, 0.3, { to: 260 });
  },
  eliteDown: (k) => {
    k.tone(130, 0.55, 1, { to: 38 });
    k.noise(0.45, 0.7, { cut: 900, to: 150 });
  },
  clang: (k) => {
    k.metal(520, [1, 2.17, 3.44], 0.4, 0.9);
    k.noise(0.02, 0.5, { type: 'highpass', cut: 3000 });
  },
  nova: (k) => {
    k.noise(0.32, 0.8, { cut: 400, to: 2800, attack: 0.05 });
    k.tone(200, 0.3, 0.7, { to: 70 });
  },
  meteor: (k) => {
    k.noise(0.4, 1, { cut: 1400, to: 120 });
    k.tone(95, 0.4, 0.9, { to: 35 });
  },
  field: (k) => {
    k.tone(880, 0.45, 0.4, { attack: 0.08 });
    k.tone(1320, 0.4, 0.25, { attack: 0.08, at: 0.05 });
  },
  zap: (k) => {
    k.tone(1300, 0.1, 0.5, { type: 'sawtooth', to: 260 });
    k.noise(0.08, 0.5, { type: 'highpass', cut: 2500 });
  },
  bloom: (k) => k.tone(620, 0.18, 0.7, { to: 990, attack: 0.02 }),
  roar: (k) => {
    k.tone(150, 0.5, 0.7, { type: 'sawtooth', to: 85, attack: 0.03 });
    k.noise(0.45, 0.7, { cut: 700, to: 250, attack: 0.03 });
  },
  bell: (k) => k.metal(660, BELL, 1.3, 0.8),
  bellBreak: (k) => {
    k.noise(0.25, 0.8, { type: 'highpass', cut: 2500 });
    k.tone(1800, 0.25, 0.4, { type: 'triangle', to: 500 });
  },
  // a stone paw landing: a low thud and grit
  pounce: (k) => {
    k.tone(130, 0.12, 0.9, { to: 60 });
    k.noise(0.06, 0.5, { cut: 1200, to: 300 });
  },
  // a wooden post knocked into the ground
  rise: (k) => {
    k.metal(330, WOOD, 0.2, 1);
    k.tone(110, 0.15, 0.6, { to: 70 });
  },
  // paper lanterns lifting on a breath of flame
  lantern: (k) => k.noise(0.45, 0.7, { type: 'bandpass', cut: 300, to: 900, q: 0.8, attack: 0.15 }),
  toss: (k) => k.noise(0.22, 0.8, { type: 'bandpass', cut: 500, to: 1800, q: 1.2, attack: 0.06 }),
  // a dry thump: noise only for the crack, since a noise tail is heard as hiss
  boom: (k) => {
    k.tone(110, 0.3, 1, { to: 40 });
    k.noise(0.08, 0.7, { cut: 2200, to: 300 });
  },
  bomblet: (k) => {
    k.tone(190, 0.12, 0.9, { to: 90 });
    k.noise(0.04, 0.5, { cut: 2000, to: 400 });
  },
  // paper fluttering out: quick bandpassed noise ticks
  talisman: (k) => [0, 0.04, 0.09].forEach((at) => k.noise(0.07, 0.7, { type: 'bandpass', cut: 1800, to: 3200, q: 3, at })),
  seal: (k) => {
    k.noise(0.12, 0.7, { cut: 1800, to: 300 });
    k.metal(980, BELL, 0.25, 0.35);
  },
  blades: (k) => {
    k.noise(0.2, 0.8, { type: 'highpass', cut: 1500, to: 5000, attack: 0.02 });
    k.metal(2100, [1, 2.3], 0.18, 0.35, 0.02);
  },
  splash: (k) => k.noise(0.32, 0.9, { cut: 3000, to: 350 }),
  howl: (k) => {
    k.tone(300, 0.35, 0.6, { type: 'triangle', to: 520, attack: 0.08 });
    k.tone(520, 0.55, 0.6, { type: 'triangle', to: 360, at: 0.3 });
  },
  summon: (k) => {
    k.tone(200, 0.45, 0.5, { to: 600, attack: 0.1 });
    k.tone(212, 0.45, 0.4, { to: 630, attack: 0.1 });
  },
  bossCast: (k) => {
    k.tone(220, 0.28, 0.6, { type: 'sawtooth', to: 440 });
    k.noise(0.2, 0.4, { type: 'bandpass', cut: 1200, q: 2 });
  },
  windup: (k) => k.tone(80, 0.6, 0.7, { type: 'sawtooth', to: 300, attack: 0.5 }),
  slam: (k) => {
    k.tone(95, 0.65, 1, { to: 30 });
    k.noise(0.55, 0.9, { cut: 600, to: 100 });
  },
  bossDown: (k) => {
    k.tone(90, 0.9, 1, { to: 28 });
    k.noise(0.8, 0.8, { cut: 800, to: 100 });
    k.metal(82, GONG, 2.4, 0.7, 0.15);
  },
  blast: (k) => {
    k.noise(0.25, 0.8, { cut: 900, to: 200 });
    k.tone(110, 0.2, 0.6, { to: 50 });
  },
  // a heavy body pushing off and flying: a low thud under a falling whoosh
  bossLeap: (k) => {
    k.tone(110, 0.18, 0.9, { to: 50 });
    k.noise(0.4, 0.8, { type: 'bandpass', cut: 400, to: 1500, q: 1, attack: 0.08 });
  },
  geyser: (k) => {
    k.tone(70, 0.3, 0.7, { to: 40 });
    k.noise(0.7, 0.9, { cut: 600, to: 4000, attack: 0.05 });
  },
  // stone grinding apart over a low crack
  grave: (k) => {
    k.noise(0.6, 0.8, { type: 'bandpass', cut: 300, to: 900, q: 1.5, attack: 0.1 });
    k.tone(75, 0.4, 0.8, { to: 40 });
  },
  boulder: (k) => {
    k.tone(85, 0.35, 1, { to: 35 });
    k.noise(0.4, 0.9, { cut: 2500, to: 200 });
  },
  nightToll: (k) => k.metal(110, BELL, 2.4, 0.9),
  nightDrop: (k) => {
    k.tone(70, 0.6, 1, { to: 28 });
    k.noise(0.5, 0.9, { cut: 900, to: 100 });
    k.metal(130, BELL, 2.2, 0.7, 0.02);
  },
  nightShell: (k) => k.noise(0.8, 0.9, { type: 'bandpass', cut: 250, to: 600, q: 2, attack: 0.1 }),
  // ice cracking: quick high ticks over a glassy ring
  nightIce: (k) => {
    [0, 0.05, 0.12, 0.2].forEach((at) => k.noise(0.05, 0.8, { type: 'highpass', cut: 3000, at }));
    k.metal(1900, [1, 2.7], 0.5, 0.3);
  },
  nightGale: (k) => k.noise(0.9, 0.9, { type: 'bandpass', cut: 400, to: 1200, q: 3, attack: 0.3 }),
  // wooden knocks of a shadow play, then a small gong
  nightPuppet: (k) => {
    [0, 0.12, 0.24].forEach((at) => k.metal(520, WOOD, 0.08, 0.8, at));
    k.metal(196, GONG, 1.2, 0.5, 0.36);
  },
  nightLeash: (k) => {
    k.noise(0.04, 1, { type: 'highpass', cut: 2500 });
    k.metal(880, [1, 2.17], 0.3, 0.5, 0.02);
  },
  nightQuake: (k) => {
    k.tone(55, 0.9, 1, { to: 30, attack: 0.05 });
    k.noise(0.8, 0.9, { cut: 500, to: 80, attack: 0.03 });
  },
  maskMark: (k) => {
    k.tone(90, 0.3, 1, { to: 55 });
    k.noise(0.05, 0.5, { cut: 1000 });
  },
  serpent: (k) => {
    k.noise(0.25, 0.7, { type: 'highpass', cut: 3500 });
    k.noise(0.3, 0.8, { cut: 2500, to: 350, at: 0.25 });
  },
  fuseLit: (k) => k.noise(0.6, 0.6, { type: 'bandpass', cut: 4500, q: 1, attack: 0.02 }),
  // a yard's doors: the bar drawn in two rising knocks, then the leaves landing. A rhythm in wood, as no blow
  // of the fight has one and the ready kick's bell is metal; the wood's band also carries on a phone's speaker
  gateOpen: (k) => {
    k.metal(430, WOOD, 0.12, 0.8);
    k.metal(560, WOOD, 0.12, 0.8, 0.1);
    k.metal(270, WOOD, 0.2, 0.7, 0.22);
    k.tone(170, 0.2, 0.8, { to: 70, at: 0.22 });
    k.noise(0.03, 0.4, { cut: 1200, at: 0.22 });
  },
  // the gate falling shut behind him: the same leaves, then the latch
  gateShut: (k) => {
    k.metal(230, WOOD, 0.16, 0.7);
    k.tone(170, 0.16, 0.8, { to: 60 });
    k.noise(0.03, 0.4, { cut: 1000 });
    k.metal(760, WOOD, 0.07, 0.5, 0.13);
  },
  // the hall's drum, struck twice; its skin rings loud enough above 200 Hz for a phone's speaker
  hallFoe: (k) => {
    for (const [at, gain] of [[0, 0.6], [0.2, 1]] as const) {
      k.tone(160, 0.36, gain * 0.8, { to: 90, at });
      k.metal(260, [1, 1.59, 2.14], 0.18, gain * 0.8, at);
      k.noise(0.02, gain * 0.4, { cut: 1800, at });
    }
  },
  // clay giving way: a crack and two shards, dry
  jar: (k) => {
    k.noise(0.03, 0.8, { type: 'bandpass', cut: 2400, q: 0.8 });
    k.metal(1150, [1, 1.47, 2.09], 0.08, 0.7);
    k.metal(1700, [1, 1.47], 0.05, 0.4, 0.045);
    k.metal(1400, [1, 1.47], 0.05, 0.3, 0.085);
  },
  gem: (k) => k.tone(1300, 0.07, 0.6, { to: 1750 }),
  levelUp: (k) => [523, 659, 784, 1047].forEach((f, i) => k.tone(f, 0.3, 0.6, { type: 'triangle', at: i * 0.06 })),
  pick: (k) => {
    k.tone(784, 0.14, 0.6, { type: 'triangle', to: 1175 });
    k.metal(1568, [1], 0.4, 0.25, 0.05);
  },
  wave: (k) => k.metal(110, GONG, 1.8, 0.8),
  cleared: (k) => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => k.tone(f, 0.4, 0.55, { type: 'triangle', at: i * 0.09 }));
    k.metal(110, GONG, 2.4, 0.7, 0.45);
  },
  tap: (k) => k.metal(1400, WOOD, 0.05, 0.7),
  // a soft rising whoosh with a wood knock as the panel lands; closing falls instead
  uiOpen: (k) => {
    k.noise(0.14, 0.6, { type: 'bandpass', cut: 600, to: 2200, q: 1.2, attack: 0.03 });
    k.metal(980, WOOD, 0.06, 0.5, 0.1);
  },
  uiClose: (k) => k.noise(0.12, 0.6, { type: 'bandpass', cut: 2000, to: 500, q: 1.2, attack: 0.01 }),
  // a paper flick
  uiTab: (k) => k.noise(0.05, 0.8, { type: 'bandpass', cut: 2600, to: 3600, q: 2.5 }),
  deal: (k) => k.noise(0.09, 0.8, { type: 'bandpass', cut: 1400, to: 4200, q: 1.8, attack: 0.01 }),
  // a seal pressed onto paper: a dull thud and a wood knock
  stamp: (k) => {
    k.tone(150, 0.12, 1, { to: 60 });
    k.noise(0.05, 0.7, { cut: 900 });
    k.metal(620, WOOD, 0.08, 0.5, 0.01);
  },
  coin: (k) => k.metal(2350, [1, 2.4], 0.07, 0.6),
  // the lid knocks, then a bright bell run
  chest: (k) => {
    k.metal(420, WOOD, 0.1, 0.9);
    [784, 988, 1175, 1568].forEach((f, i) => k.tone(f, 0.35, 0.45, { type: 'triangle', at: 0.08 + i * 0.05 }));
    k.metal(1568, BELL, 0.9, 0.3, 0.25);
  },
};

/** One second of white noise, made once per context and sliced by every burst. */
export function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
