import { loopOf } from "./samples";

type Memory = Pick<Storage, "getItem" | "setItem">;
export type CampusSound = Readonly<{ wake: () => void; pause: () => void; toggle: () => void; isMuted: () => boolean; follow: (breeze: number) => void }>;

const RECORDING_URL = "/sound/trees_in_wind.mp3";
const MEMORY_KEY = "back-to-campus.sound";
const OFF = "off";
const SEAM_SECONDS = 2;
const EARS = [{ pan: -0.6, pace: 0.96, startSeconds: 0 }, { pan: 0.6, pace: 1.03, startSeconds: 11 }] as const;
const LULL = { volume: 0.02, brightHertz: 700 } as const;
const GUST = { volume: 0.075, brightHertz: 3200 } as const;
const SWELL_SECONDS = 0.5;
const FADE_SECONDS = 0.6;
const FIRST_BREEZE_SECONDS = 2.5;

export function createCampusSound(memory: Memory): CampusSound {
  let isMuted = memory.getItem(MEMORY_KEY) === OFF;
  let playing: Playing | undefined;
  const wake = (): void => {
    if (isMuted) return;
    if (playing !== undefined) return void playing.context.resume();
    playing = startPlaying();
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
    follow: (breeze) => {
      if (playing === undefined) return;
      const { context, volume, brightness } = playing;
      volume.gain.setTargetAtTime(between(LULL.volume, GUST.volume, breeze), context.currentTime, SWELL_SECONDS);
      brightness.frequency.setTargetAtTime(between(LULL.brightHertz, GUST.brightHertz, breeze), context.currentTime, SWELL_SECONDS);
    },
  };
}

const between = (low: number, high: number, share: number): number => low * (high / low) ** share;

type Playing = Readonly<{ context: AudioContext; master: GainNode; volume: GainNode; brightness: BiquadFilterNode }>;

function startPlaying(): Playing {
  const context = new AudioContext();
  const master = new GainNode(context, { gain: 0 });
  const volume = new GainNode(context, { gain: LULL.volume });
  const brightness = new BiquadFilterNode(context, { type: "lowpass", frequency: LULL.brightHertz, Q: 0.4 });
  brightness.connect(volume).connect(master).connect(context.destination);
  void loadWind(context).then((wind) => {
    for (const { pan, pace, startSeconds } of EARS) {
      const source = new AudioBufferSourceNode(context, { buffer: wind, loop: true, playbackRate: pace });
      source.connect(new StereoPannerNode(context, { pan })).connect(brightness);
      source.start(0, startSeconds);
    }
    master.gain.setTargetAtTime(1, context.currentTime, FIRST_BREEZE_SECONDS);
  });
  return { context, master, volume, brightness };
}

async function loadWind(context: AudioContext): Promise<AudioBuffer> {
  const response = await fetch(RECORDING_URL);
  if (!response.ok) throw new Error(`could not load ${RECORDING_URL}: ${response.status}`);
  const recording = await context.decodeAudioData(await response.arrayBuffer());
  const samples = loopOf(recording.getChannelData(0), Math.round(recording.sampleRate * SEAM_SECONDS));
  const wind = new AudioBuffer({ length: samples.length, sampleRate: recording.sampleRate });
  wind.copyToChannel(samples, 0);
  return wind;
}
