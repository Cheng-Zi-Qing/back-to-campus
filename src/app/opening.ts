import { valueAt } from "./keyframes";
import type { Key } from "./keyframes";

export type OpeningMoment = Readonly<{ open: number; blur: number; glare: number; haze: number; lift: number; turn: number; roll: number; isOver: boolean }>;

export const OPENING_SECONDS = 10.5;
const EYELIDS: readonly Key[] = [[0, 0], [1.2, 0], [1.9, 0.16], [2.3, 0.015], [2.6, 0.015], [3.2, 0.4], [3.5, 0.05], [4.3, 1], [OPENING_SECONDS, 1]];
const BLUR: readonly Key[] = [[0, 1], [2.6, 1], [4.3, 0.55], [5.1, 0.14], [5.9, 0.055], [6.7, 0.13], [7.6, 0.055], [8.3, 0.6], [10.1, 0], [OPENING_SECONDS, 0]];
const GLARE: readonly Key[] = [[0, 1], [2.6, 0.85], [4.9, 0.25], [7.6, 0.12], [8.3, 0.35], [9.8, 0], [OPENING_SECONDS, 0]];
const HAZE: readonly Key[] = [[0, 1], [2.6, 0.9], [4.5, 0.55], [5.2, 0.3], [7.6, 0.3], [8.3, 0.6], [10.2, 0], [OPENING_SECONDS, 0]];
const LIFT: readonly Key[] = [[0, 0.5], [3.4, 0.46], [5.2, 0.06], [7.8, 0.05], [9.8, 0], [OPENING_SECONDS, 0]];
const TURN: readonly Key[] = [[0, -0.14], [3.4, -0.1], [4.6, 0.05], [5.9, 0.65], [7.7, -0.65], [9.8, 0], [OPENING_SECONDS, 0]];
const ROLL: readonly Key[] = [[0, 0.07], [3.4, 0.055], [5.2, -0.015], [7.8, 0.02], [9.8, 0], [OPENING_SECONDS, 0]];
const SHADE: readonly Key[] = [[0.03, 1], [0.18, 0]];
const REPLAY_KEY = "opening";

export function openingAt(clock: number): OpeningMoment {
  const seconds = Math.max(0, clock);
  const at = (keys: readonly Key[]): number => valueAt(keys, seconds);
  return { open: at(EYELIDS), blur: at(BLUR), glare: at(GLARE), haze: at(HAZE), lift: at(LIFT), turn: at(TURN), roll: at(ROLL), isOver: seconds >= OPENING_SECONDS };
}

export const shadeOf = (open: number): number => valueAt(SHADE, open);

type Visit = Readonly<{ search: string; hasPose: boolean; wasSeen: boolean; wantsStill: boolean }>;

export function shouldOpen({ search, hasPose, wasSeen, wantsStill }: Visit): boolean {
  return new URLSearchParams(search).has(REPLAY_KEY) || (!hasPose && !wasSeen && !wantsStill);
}

export type Opening = Readonly<{ isPlaying: () => boolean; clock: () => number; whenTouched: (then: () => void) => void; advance: (seconds: number) => OpeningMoment; cancel: () => void }>;
type Eyes = Readonly<{ element: HTMLElement; onEnd: () => void }>;
const GESTURES = ["keydown", "pointerdown"] as const;

export function closeEyes({ element, onEnd }: Eyes): Opening {
  let elapsed = 0;
  let isPlaying = true;
  let onTouch: (() => void) | undefined;
  let isStarted = false;
  const cancel = (): void => {
    isPlaying = false;
    delete document.body.dataset["opening"];
    element.remove();
    for (const gesture of GESTURES) window.removeEventListener(gesture, touch);
  };
  const end = (): void => {
    if (!isPlaying) return;
    cancel();
    onEnd();
  };
  const touch = (): void => {
    if (isStarted || onTouch === undefined) return;
    isStarted = true;
    onTouch();
  };
  document.body.dataset["opening"] = "yes";
  element.hidden = false;
  for (const gesture of GESTURES) window.addEventListener(gesture, touch);
  return {
    cancel,
    isPlaying: () => isPlaying,
    clock: () => elapsed,
    whenTouched: (then) => { onTouch = then; },
    advance: (seconds) => {
      if (isStarted) elapsed += seconds;
      const moment = openingAt(elapsed);
      for (const name of ["open", "blur", "glare", "haze"] as const) element.style.setProperty(`--${name}`, moment[name].toFixed(3));
      element.style.setProperty("--shade", shadeOf(moment.open).toFixed(3));
      if (moment.isOver) end();
      return moment;
    },
  };
}
