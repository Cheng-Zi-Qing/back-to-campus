import { createWindVoice, loadWind } from "./windVoice";
import type { WindVoice } from "./windVoice";

type Memory = Pick<Storage, "getItem" | "setItem">;
export type CampusSound = Readonly<{ wake: () => void; pause: () => void; toggle: () => void; isMuted: () => boolean; follow: (breeze: number) => void }>;

const MEMORY_KEY = "back-to-campus.sound";
const OFF = "off";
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
      playing?.wind.blow(breeze);
    },
  };
}

type Playing = Readonly<{ context: AudioContext; master: GainNode; wind: WindVoice }>;

function startPlaying(): Playing {
  const context = new AudioContext();
  const master = new GainNode(context, { gain: 0 });
  master.connect(context.destination);
  const wind = createWindVoice(context, master);
  void loadWind(context).then((recording) => {
    wind.play(recording);
    master.gain.setTargetAtTime(1, context.currentTime, FIRST_BREEZE_SECONDS);
  });
  return { context, master, wind };
}
