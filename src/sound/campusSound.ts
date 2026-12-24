import type { Random } from "../random";
import { windSamples } from "./samples";

type Memory = Pick<Storage, "getItem" | "setItem">;
type SoundSpec = Readonly<{ random: Random; memory: Memory }>;
export type CampusSound = Readonly<{ wake: () => void; pause: () => void; toggle: () => void; isMuted: () => boolean }>;

const MEMORY_KEY = "back-to-campus.sound";
const OFF = "off";
const WIND_SECONDS = 20;
const NO_RUMBLE_BELOW_HERTZ = 210;
const NO_HISS_ABOVE_HERTZ = 900;
const BREEZES = [
  { pan: -0.55, pace: 0.94, startSeconds: 0, volume: 0.0085, gusts: [{ hertz: 0.053, strength: 0.0048 }, { hertz: 0.031, strength: 0.0035 }] },
  { pan: 0.55, pace: 1.05, startSeconds: 9, volume: 0.0085, gusts: [{ hertz: 0.043, strength: 0.0048 }, { hertz: 0.027, strength: 0.0035 }] },
] as const;
const FADE_SECONDS = 0.6;
const FIRST_BREEZE_SECONDS = 2.5;

export function createCampusSound({ random, memory }: SoundSpec): CampusSound {
  let isMuted = memory.getItem(MEMORY_KEY) === OFF;
  let playing: Playing | undefined;
  const wake = (): void => {
    if (isMuted) return;
    if (playing !== undefined) return void playing.context.resume();
    playing = startPlaying(random);
  };
  return {
    wake,
    pause: () => { void playing?.context.suspend(); },
    isMuted: () => isMuted,
    toggle: () => {
      isMuted = !isMuted;
      memory.setItem(MEMORY_KEY, isMuted ? OFF : "on");
      wake();
      playing?.master.gain.setTargetAtTime(isMuted ? 0 : 1, playing.context.currentTime, FADE_SECONDS / 3);
    },
  };
}

type Playing = Readonly<{ context: AudioContext; master: GainNode }>;

function startPlaying(random: Random): Playing {
  const context = new AudioContext();
  const master = new GainNode(context, { gain: 0 });
  master.connect(context.destination);
  master.gain.setTargetAtTime(1, context.currentTime, FIRST_BREEZE_SECONDS);
  const { sampleRate: rate } = context;
  blow(context, { master, wind: bufferOf(context, windSamples({ rate, seconds: WIND_SECONDS }, random)) });
  return { context, master };
}

function bufferOf(context: AudioContext, samples: Float32Array<ArrayBuffer>): AudioBuffer {
  const buffer = new AudioBuffer({ length: samples.length, sampleRate: context.sampleRate });
  buffer.copyToChannel(samples, 0);
  return buffer;
}

function blow(context: AudioContext, { master, wind }: Readonly<{ master: GainNode; wind: AudioBuffer }>): void {
  for (const { pan, pace, startSeconds, volume, gusts } of BREEZES) {
    const source = new AudioBufferSourceNode(context, { buffer: wind, loop: true, playbackRate: pace });
    const breeze = new GainNode(context, { gain: volume });
    source
      .connect(new BiquadFilterNode(context, { type: "highpass", frequency: NO_RUMBLE_BELOW_HERTZ, Q: 0.5 }))
      .connect(new BiquadFilterNode(context, { type: "lowpass", frequency: NO_HISS_ABOVE_HERTZ, Q: 0.5 }))
      .connect(breeze)
      .connect(new StereoPannerNode(context, { pan }))
      .connect(master);
    for (const { hertz, strength } of gusts) {
      const gust = new OscillatorNode(context, { frequency: hertz });
      gust.connect(new GainNode(context, { gain: strength })).connect(breeze.gain);
      gust.start();
    }
    source.start(0, startSeconds);
  }
}
