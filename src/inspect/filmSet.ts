import { valueAt } from "../app/keyframes";
import type { Key } from "../app/keyframes";
import { shadeOf } from "../app/opening";
import type { Random } from "../random";
import { renderCheers } from "../sound/cheerVoice";
import type { TimeOfDay } from "../atmosphere/weather";

type Point = Readonly<{ x: number; y: number; z: number }>;
export type FilmFrame = Readonly<{ eye: Point; heading: number; pitch: number; step: number; shaded: Point; open: number }>;
type Stage = Readonly<{ groundAt: (x: number, z: number) => number; stop: () => void; changeTime: (time: TimeOfDay) => Promise<void>; restart: () => void; draw: (frame: FilmFrame) => void; random: Random; eyelids: HTMLElement }>;
type Cheers = Readonly<{ volume: readonly Key[]; nearness: readonly Key[] }>;
export type FilmSet = Readonly<{ groundAt: Stage["groundAt"]; begin: (time: TimeOfDay) => Promise<void>; show: (frame: FilmFrame) => Promise<void>; cheers: (cheers: Cheers, seconds: number) => Promise<string> }>;

const nextPaint = (): Promise<void> => new Promise((resolve) => { requestAnimationFrame(() => resolve()); });

export function createFilmSet({ groundAt, stop, changeTime, restart, draw, random, eyelids }: Stage): FilmSet {
  return {
    groundAt,
    begin: async (time) => {
      stop();
      await changeTime(time);
      restart();
    },
    show: async (frame) => {
      await nextPaint();
      draw(frame);
      setLids(eyelids, frame.open);
      await nextPaint();
    },
    cheers: async ({ volume, nearness }, seconds) => {
      const heard = await renderCheers((at) => ({ volume: valueAt(volume, at), nearness: valueAt(nearness, at) }), seconds, random);
      const [left, right] = [heard.getChannelData(0), heard.getChannelData(1)];
      return textOf(Float32Array.from({ length: heard.length * 2 }, (_, index) => (index % 2 === 0 ? left : right)[Math.floor(index / 2)] ?? 0));
    },
  };
}

function setLids(eyelids: HTMLElement, open: number): void {
  eyelids.hidden = open === 1;
  for (const [name, value] of Object.entries({ open, shade: shadeOf(open), blur: 0, glare: 0, haze: 0 })) eyelids.style.setProperty(`--${name}`, value.toFixed(3));
}

const CHUNK_BYTES = 32_768;
function textOf(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.buffer);
  const chunks = Array.from({ length: Math.ceil(bytes.length / CHUNK_BYTES) }, (_, index) => String.fromCharCode(...bytes.subarray(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES)));
  return btoa(chunks.join(""));
}
