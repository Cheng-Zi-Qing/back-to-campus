import { createWindVoice, loadWind } from "../sound/windVoice";

const SAMPLE_RATE = 44_100;
const SETTLE_SECONDS = 8;
const LISTEN_SECONDS = 12;
const HISS_HERTZ = 2000;

export type Heard = Readonly<{ breeze: number; decibels: number; hissShare: number }>;

const powerOf = (sound: AudioBuffer): number => {
  const channels = Array.from({ length: sound.numberOfChannels }, (_, channel) => sound.getChannelData(channel).subarray(SETTLE_SECONDS * SAMPLE_RATE));
  return channels.reduce((sum, samples) => sum + samples.reduce((total, sample) => total + sample * sample, 0) / samples.length, 0) / channels.length;
};

async function render(breeze: number, filters: readonly BiquadFilterOptions[]): Promise<number> {
  const context = new OfflineAudioContext(2, (SETTLE_SECONDS + LISTEN_SECONDS) * SAMPLE_RATE, SAMPLE_RATE);
  const ear = new GainNode(context);
  filters.reduce<AudioNode>((from, options) => from.connect(new BiquadFilterNode(context, options)), ear).connect(context.destination);
  const wind = createWindVoice(context, ear);
  wind.play(await loadWind(context));
  wind.blow(breeze);
  return powerOf(await context.startRendering());
}

export async function hearWind(breeze: number): Promise<Heard> {
  const hissOnly = [1, 2].map((): BiquadFilterOptions => ({ type: "highpass", frequency: HISS_HERTZ, Q: Math.SQRT1_2 }));
  const [whole, hiss] = await Promise.all([render(breeze, []), render(breeze, hissOnly)]);
  return { breeze, decibels: 10 * Math.log10(whole), hissShare: hiss / whole };
}
