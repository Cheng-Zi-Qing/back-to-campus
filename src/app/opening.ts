import { valueAt } from "./keyframes";
import type { Key } from "./keyframes";

export type OpeningMoment = Readonly<{ open: number; blur: number; glare: number; haze: number; lift: number; turn: number; roll: number; isOver: boolean }>;

export const OPENING_SECONDS = 16.5;
const EYELIDS: readonly Key[] = [[0, 0], [1.2, 0], [2.4, 0.16], [3.1, 0.015], [3.8, 0.015], [4.9, 0.4], [5.3, 0.05], [6.7, 1], [OPENING_SECONDS, 1]];
const BLUR: readonly Key[] = [[0, 1], [3.8, 1], [6.7, 0.55], [8, 0.14], [9.5, 0.055], [10.6, 0.13], [12, 0.055], [13.2, 0.6], [15.8, 0], [OPENING_SECONDS, 0]];
const GLARE: readonly Key[] = [[0, 1], [3.8, 0.85], [7.6, 0.25], [12, 0.12], [13.2, 0.35], [15.4, 0], [OPENING_SECONDS, 0]];
const HAZE: readonly Key[] = [[0, 1], [3.8, 0.9], [7, 0.55], [8.2, 0.3], [12, 0.3], [13.2, 0.6], [16, 0], [OPENING_SECONDS, 0]];
const LIFT: readonly Key[] = [[0, 0.5], [5.2, 0.46], [8.2, 0.06], [12.4, 0.05], [15.4, 0], [OPENING_SECONDS, 0]];
const TURN: readonly Key[] = [[0, -0.14], [5.2, -0.1], [7.4, 0.05], [9.6, 0.8], [12.2, -0.8], [15.2, 0], [OPENING_SECONDS, 0]];
const ROLL: readonly Key[] = [[0, 0.07], [5.2, 0.055], [8.2, -0.015], [12.4, 0.02], [15.4, 0], [OPENING_SECONDS, 0]];
const REPLAY_KEY = "opening";

export function openingAt(clock: number): OpeningMoment {
  const seconds = Math.max(0, clock);
  const at = (keys: readonly Key[]): number => valueAt(keys, seconds);
  return { open: at(EYELIDS), blur: at(BLUR), glare: at(GLARE), haze: at(HAZE), lift: at(LIFT), turn: at(TURN), roll: at(ROLL), isOver: seconds >= OPENING_SECONDS };
}

type Visit = Readonly<{ search: string; hasPose: boolean; wasSeen: boolean; wantsStill: boolean }>;

export function shouldOpen({ search, hasPose, wasSeen, wantsStill }: Visit): boolean {
  return new URLSearchParams(search).has(REPLAY_KEY) || (!hasPose && !wasSeen && !wantsStill);
}

export type Opening = Readonly<{ isPlaying: () => boolean; clock: () => number; whenTouched: (then: () => void) => void; advance: (seconds: number) => OpeningMoment; cancel: () => void }>;
type Eyes = Readonly<{ element: HTMLElement; onEnd: () => void }>;
const GESTURES = ["keydown", "pointerdown"] as const;
const FIRST_SKIP_SECONDS = 1.5;

export function closeEyes({ element, onEnd }: Eyes): Opening {
  let elapsed = 0;
  let isPlaying = true;
  let isStarted = false;
  let onTouch: (() => void) | undefined;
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
  const start = (): void => {
    isStarted = true;
    onTouch?.();
  };
  const touch = (): void => {
    if (isStarted) return elapsed > FIRST_SKIP_SECONDS ? end() : undefined;
    if (onTouch !== undefined) start();
  };
  document.body.dataset["opening"] = "yes";
  element.hidden = false;
  for (const gesture of GESTURES) window.addEventListener(gesture, touch);
  return {
    cancel,
    isPlaying: () => isPlaying,
    clock: () => elapsed,
    whenTouched: (then) => {
      onTouch = then;
      if (navigator.userActivation.hasBeenActive) start();
    },
    advance: (seconds) => {
      if (isStarted) elapsed += seconds;
      const moment = openingAt(elapsed);
      for (const name of ["open", "blur", "glare", "haze"] as const) element.style.setProperty(`--${name}`, moment[name].toFixed(3));
      if (moment.isOver) end();
      return moment;
    },
  };
}
