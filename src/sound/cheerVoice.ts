import { randomBetween } from "../random";
import type { Random } from "../random";
import { loopOf } from "./samples";

const LOOP_SECONDS = 9;
const SEAM_SECONDS = 1.5;
const RATE = 24_000;
const VOICES = 150;
const CLAPPERS = 46;
const CLAP_SECONDS = 0.03;
const WHISTLES = 5;
const ROAR = [{ hertz: 700, Q: 1.2, gain: 0.05 }, { hertz: 1200, Q: 1.4, gain: 0.05 }] as const;
type Throat = Readonly<{ pitch: readonly [number, number]; mouth: readonly number[] }>;
const LOW_THROAT: Throat = { pitch: [170, 330], mouth: [700, 1150, 2600] };
const HIGH_THROAT: Throat = { pitch: [320, 640], mouth: [880, 1500, 3000] };
const SHOUT_SECONDS = [0.7, 2.4] as const;
const LOUDEST = 0.34;
const FAR_HERTZ = 320;
const NEAR_HERTZ = 5200;
const FOLLOW_SECONDS = 0.25;
const EARS = [-0.75, 0.75] as const;

export type Cheering = Readonly<{ volume: number; nearness: number }>;
export type CheerVoice = Readonly<{ follow: (cheering: Cheering) => void; stop: () => void }>;

export async function createCheerVoice(context: AudioContext, output: AudioNode, random: Random): Promise<CheerVoice> {
  const crowds = await Promise.all(EARS.map(() => renderCrowd(random)));
  const volume = new GainNode(context, { gain: 0 });
  const distance = new BiquadFilterNode(context, { type: "lowpass", frequency: FAR_HERTZ, Q: 0.3 });
  distance.connect(volume).connect(output);
  const sources = crowds.map((buffer, ear) => {
    const source = new AudioBufferSourceNode(context, { buffer, loop: true });
    source.connect(new StereoPannerNode(context, { pan: EARS[ear] ?? 0 })).connect(distance);
    source.start();
    return source;
  });
  return {
    follow: ({ volume: loudness, nearness }) => {
      volume.gain.setTargetAtTime(loudness * LOUDEST, context.currentTime, FOLLOW_SECONDS);
      distance.frequency.setTargetAtTime(cutoffAt(nearness), context.currentTime, FOLLOW_SECONDS);
    },
    stop: () => {
      for (const source of sources) source.stop();
      volume.disconnect();
    },
  };
}

const FILM_RATE = 48_000;
const FILM_STEP_SECONDS = 0.05;
export async function renderCheers(cheeringAt: (seconds: number) => Cheering, seconds: number, random: Random): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(2, Math.round(seconds * FILM_RATE), FILM_RATE);
  const volume = new GainNode(context, { gain: 0 });
  const distance = new BiquadFilterNode(context, { type: "lowpass", frequency: FAR_HERTZ, Q: 0.3 });
  distance.connect(volume).connect(context.destination);
  for (let at = 0; at <= seconds; at += FILM_STEP_SECONDS) {
    const cheering = cheeringAt(at);
    volume.gain.linearRampToValueAtTime(cheering.volume, at);
    distance.frequency.linearRampToValueAtTime(cutoffAt(cheering.nearness), at);
  }
  const crowds = await Promise.all(EARS.map(() => renderCrowd(random)));
  crowds.forEach((buffer, ear) => {
    const source = new AudioBufferSourceNode(context, { buffer, loop: true });
    source.connect(new StereoPannerNode(context, { pan: EARS[ear] ?? 0 })).connect(distance);
    source.start();
  });
  return context.startRendering();
}

const cutoffAt = (nearness: number): number => FAR_HERTZ * (NEAR_HERTZ / FAR_HERTZ) ** nearness;

export async function renderCrowd(random: Random): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(1, LOOP_SECONDS * RATE, RATE);
  const mix = new GainNode(context, { gain: 1 });
  mix.connect(context.destination);
  addRoar(context, mix, random);
  for (let voice = 0; voice < VOICES; voice++) addVoice(context, mix, random);
  for (let clapper = 0; clapper < CLAPPERS; clapper++) addClaps(context, mix, random);
  for (let whistle = 0; whistle < WHISTLES; whistle++) addWhistle(context, mix, random);
  const rendered = (await context.startRendering()).getChannelData(0);
  const loud = rendered.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  const samples = loopOf(rendered.map((sample) => sample / loud), SEAM_SECONDS * RATE);
  const loop = new AudioBuffer({ length: samples.length, sampleRate: RATE });
  loop.copyToChannel(samples, 0);
  return loop;
}

function addRoar(context: OfflineAudioContext, mix: AudioNode, random: Random): void {
  const noise = new AudioBuffer({ length: LOOP_SECONDS * RATE, sampleRate: RATE });
  noise.copyToChannel(Float32Array.from({ length: noise.length }, () => random() * 2 - 1), 0);
  for (const { hertz, Q, gain } of ROAR) {
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    const swell = new GainNode(context, { gain });
    for (let at = 0; at < LOOP_SECONDS; at += 0.6) swell.gain.linearRampToValueAtTime(gain * randomBetween(random, 0.7, 1.25), at);
    source.connect(new BiquadFilterNode(context, { type: "bandpass", frequency: hertz, Q })).connect(swell).connect(mix);
    source.start();
  }
}

function addClaps(context: OfflineAudioContext, mix: AudioNode, random: Random): void {
  const pace = randomBetween(random, 0.2, 0.36);
  const clap = new AudioBuffer({ length: CLAP_SECONDS * RATE, sampleRate: RATE });
  clap.copyToChannel(Float32Array.from({ length: clap.length }, (_, index) => (random() * 2 - 1) * Math.exp((-7 * index) / clap.length)), 0);
  const palm = new BiquadFilterNode(context, { type: "bandpass", frequency: randomBetween(random, 1100, 2400), Q: 1.6 });
  palm.connect(new GainNode(context, { gain: randomBetween(random, 0.05, 0.3) })).connect(mix);
  for (let at = randomBetween(random, 0, pace); at < LOOP_SECONDS; at += pace * randomBetween(random, 0.92, 1.08)) {
    const source = new AudioBufferSourceNode(context, { buffer: clap });
    source.connect(palm);
    source.start(at);
  }
}

function addWhistle(context: OfflineAudioContext, mix: AudioNode, random: Random): void {
  const at = randomBetween(random, 0.5, LOOP_SECONDS - 2);
  const pitch = randomBetween(random, 1700, 2600);
  const lips = new OscillatorNode(context, { frequency: pitch });
  lips.frequency.setValueAtTime(pitch, at);
  lips.frequency.linearRampToValueAtTime(pitch * 1.45, at + 0.25);
  lips.frequency.linearRampToValueAtTime(pitch * 0.85, at + 0.7);
  const breath = new GainNode(context, { gain: 0 });
  breath.gain.setValueAtTime(0, at);
  breath.gain.linearRampToValueAtTime(randomBetween(random, 0.03, 0.08), at + 0.08);
  breath.gain.linearRampToValueAtTime(0, at + 0.75);
  lips.connect(breath).connect(mix);
  lips.start(at);
  lips.stop(at + 0.8);
}

function addVoice(context: OfflineAudioContext, mix: AudioNode, random: Random): void {
  const { pitch, mouth } = random() < 0.6 ? LOW_THROAT : HIGH_THROAT;
  const loudness = new GainNode(context, { gain: 0 });
  const throat = new OscillatorNode(context, { type: "sawtooth", frequency: randomBetween(random, ...pitch) });
  for (let at = randomBetween(random, 0, 1.5); at < LOOP_SECONDS;) {
    const long = randomBetween(random, ...SHOUT_SECONDS);
    const high = randomBetween(random, ...pitch);
    throat.frequency.setValueAtTime(high * 0.8, at);
    throat.frequency.linearRampToValueAtTime(high * 1.12, at + long * 0.35);
    throat.frequency.linearRampToValueAtTime(high * 0.85, at + long);
    loudness.gain.setValueAtTime(0, at);
    loudness.gain.linearRampToValueAtTime(randomBetween(random, 0.02, 0.12), at + long * 0.3);
    loudness.gain.linearRampToValueAtTime(0, at + long);
    at += long + randomBetween(random, 0.05, 0.9);
  }
  for (const hertz of mouth) throat.connect(new BiquadFilterNode(context, { type: "bandpass", frequency: hertz * randomBetween(random, 0.88, 1.12), Q: 5 })).connect(loudness);
  loudness.connect(mix);
  throat.start();
}
