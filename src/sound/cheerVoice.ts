import { randomBetween } from "../random";
import type { Random } from "../random";
import { loopOf } from "./samples";

const LOOP_SECONDS = 9;
const SEAM_SECONDS = 1.5;
const RATE = 24_000;
const VOICES = 110;
const ROAR = [{ hertz: 480, Q: 0.7, gain: 0.5 }, { hertz: 950, Q: 0.9, gain: 0.42 }, { hertz: 1900, Q: 0.8, gain: 0.16 }] as const;
type Throat = Readonly<{ pitch: readonly [number, number]; mouth: readonly number[] }>;
const LOW_THROAT: Throat = { pitch: [130, 260], mouth: [620, 1080] };
const HIGH_THROAT: Throat = { pitch: [250, 520], mouth: [850, 1450] };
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
      distance.frequency.setTargetAtTime(FAR_HERTZ * (NEAR_HERTZ / FAR_HERTZ) ** nearness, context.currentTime, FOLLOW_SECONDS);
    },
    stop: () => {
      for (const source of sources) source.stop();
      volume.disconnect();
    },
  };
}

export async function renderCrowd(random: Random): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(1, LOOP_SECONDS * RATE, RATE);
  const mix = new GainNode(context, { gain: 1 });
  mix.connect(context.destination);
  addRoar(context, mix, random);
  for (let voice = 0; voice < VOICES; voice++) addVoice(context, mix, random);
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
    loudness.gain.linearRampToValueAtTime(randomBetween(random, 0.01, 0.045), at + long * 0.3);
    loudness.gain.linearRampToValueAtTime(0, at + long);
    at += long + randomBetween(random, 0.05, 0.9);
  }
  for (const hertz of mouth) throat.connect(new BiquadFilterNode(context, { type: "bandpass", frequency: hertz * randomBetween(random, 0.88, 1.12), Q: 5 })).connect(loudness);
  loudness.connect(mix);
  throat.start();
}
