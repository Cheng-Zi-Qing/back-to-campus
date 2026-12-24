import { loopOf } from "./samples";

const RECORDING_URL = "/sound/trees_in_wind.mp3";
const SEAM_SECONDS = 2;
const EARS = [{ pan: -0.6, pace: 0.96, startSeconds: 0 }, { pan: 0.6, pace: 1.03, startSeconds: 11 }] as const;
const LULL = { volume: 0.02, brightHertz: 700 } as const;
const GUST = { volume: 0.075, brightHertz: 3200 } as const;
const SWELL_SECONDS = 0.5;

export type WindVoice = Readonly<{ play: (recording: AudioBuffer) => void; blow: (breeze: number) => void }>;

const between = (low: number, high: number, share: number): number => low * (high / low) ** share;

export function createWindVoice(context: BaseAudioContext, output: AudioNode): WindVoice {
  const volume = new GainNode(context, { gain: LULL.volume });
  const brightness = new BiquadFilterNode(context, { type: "lowpass", frequency: LULL.brightHertz, Q: 0.4 });
  brightness.connect(volume).connect(output);
  return {
    play: (recording) => {
      for (const { pan, pace, startSeconds } of EARS) {
        const source = new AudioBufferSourceNode(context, { buffer: recording, loop: true, playbackRate: pace });
        source.connect(new StereoPannerNode(context, { pan })).connect(brightness);
        source.start(0, startSeconds);
      }
    },
    blow: (breeze) => {
      volume.gain.setTargetAtTime(between(LULL.volume, GUST.volume, breeze), context.currentTime, SWELL_SECONDS);
      brightness.frequency.setTargetAtTime(between(LULL.brightHertz, GUST.brightHertz, breeze), context.currentTime, SWELL_SECONDS);
    },
  };
}

export async function loadWind(context: BaseAudioContext): Promise<AudioBuffer> {
  const response = await fetch(RECORDING_URL);
  if (!response.ok) throw new Error(`could not load ${RECORDING_URL}: ${response.status}`);
  const recording = await context.decodeAudioData(await response.arrayBuffer());
  const samples = loopOf(recording.getChannelData(0), Math.round(recording.sampleRate * SEAM_SECONDS));
  const wind = new AudioBuffer({ length: samples.length, sampleRate: recording.sampleRate });
  wind.copyToChannel(samples, 0);
  return wind;
}
