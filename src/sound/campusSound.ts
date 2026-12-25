import type { Random } from "../random";
import { createCheerVoice } from "./cheerVoice";
import type { Cheering, CheerVoice } from "./cheerVoice";
import { createWindVoice, loadWind } from "./windVoice";
import type { WindVoice } from "./windVoice";

type Memory = Pick<Storage, "getItem" | "setItem">;
export type CampusSound = Readonly<{ wake: () => void; pause: () => void; toggle: () => void; isMuted: () => boolean; follow: (breeze: number) => void; cheer: (cheering: Cheering, random: Random) => void }>;

const MEMORY_KEY = "back-to-campus.sound";
const OFF = "off";
const FADE_SECONDS = 0.6;
const FIRST_BREEZE_SECONDS = 2.5;

export function createCampusSound(memory: Memory): CampusSound {
  let isMuted = memory.getItem(MEMORY_KEY) === OFF;
  let playing: Playing | undefined;
  let cheers: CheerVoice | undefined;
  let isTuning = false;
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
    cheer: (cheering, random) => {
      if (playing?.context.state !== "running") return;
      playing.dreamless.gain.setTargetAtTime(cheering.volume > 0 ? 0 : 1, playing.context.currentTime, FADE_SECONDS);
      if (cheers !== undefined) {
        cheers.follow(cheering);
        if (cheering.volume === 0 && cheering.nearness === 0) cheers = void cheers.stop();
        return;
      }
      if (isTuning || cheering.volume === 0) return;
      isTuning = true;
      void createCheerVoice(playing.context, playing.voices, random).then((voice) => { cheers = voice; });
    },
    follow: (breeze) => {
      playing?.wind.blow(breeze);
    },
  };
}

type Playing = Readonly<{ context: AudioContext; master: GainNode; voices: GainNode; wind: WindVoice; dreamless: GainNode }>;

function startPlaying(): Playing {
  const context = new AudioContext();
  const master = new GainNode(context, { gain: 1 });
  master.connect(context.destination);
  const voices = new GainNode(context, { gain: 1 });
  voices.connect(master);
  const air = new GainNode(context, { gain: 0 });
  const dreamless = new GainNode(context, { gain: 1 });
  air.connect(dreamless).connect(master);
  const wind = createWindVoice(context, air);
  void loadWind(context).then((recording) => {
    wind.play(recording);
    air.gain.setTargetAtTime(1, context.currentTime, FIRST_BREEZE_SECONDS);
  });
  return { context, master, voices, wind, dreamless };
}
