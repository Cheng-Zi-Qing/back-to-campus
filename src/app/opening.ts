export type OpeningMoment = Readonly<{ open: number; blur: number; glare: number; haze: number; lift: number; turn: number; roll: number; isOver: boolean }>;
type Key = readonly [second: number, value: number];

export const OPENING_SECONDS = 11.5;
const EYELIDS: readonly Key[] = [[0, 0], [1.2, 0], [2.4, 0.16], [3.1, 0.015], [3.8, 0.015], [4.9, 0.4], [5.3, 0.05], [6.7, 1], [OPENING_SECONDS, 1]];
const BLUR: readonly Key[] = [[0, 1], [3.8, 1], [6.7, 0.5], [7.5, 0.24], [8.4, 0.44], [10.6, 0], [OPENING_SECONDS, 0]];
const GLARE: readonly Key[] = [[0, 1], [3.8, 0.85], [7.4, 0.25], [9.6, 0], [OPENING_SECONDS, 0]];
const HAZE: readonly Key[] = [[0, 1], [3.8, 0.9], [7, 0.55], [8.4, 0.4], [11, 0], [OPENING_SECONDS, 0]];
const LIFT: readonly Key[] = [[0, 0.5], [5.2, 0.46], [10.8, 0], [OPENING_SECONDS, 0]];
const TURN: readonly Key[] = [[0, -0.14], [5.2, -0.1], [8, 0.05], [10.8, 0], [OPENING_SECONDS, 0]];
const ROLL: readonly Key[] = [[0, 0.07], [5.2, 0.055], [8.2, -0.015], [10.8, 0], [OPENING_SECONDS, 0]];
const REPLAY_KEY = "opening";

export function openingAt(clock: number): OpeningMoment {
  const seconds = Math.max(0, clock);
  const at = (keys: readonly Key[]): number => valueAt(keys, seconds);
  return { open: at(EYELIDS), blur: at(BLUR), glare: at(GLARE), haze: at(HAZE), lift: at(LIFT), turn: at(TURN), roll: at(ROLL), isOver: seconds >= OPENING_SECONDS };
}

function valueAt(keys: readonly Key[], seconds: number): number {
  const later = keys.findIndex(([at]) => at > seconds);
  const [from, to] = [keys[later === -1 ? keys.length - 1 : Math.max(0, later - 1)], keys[later]];
  if (from === undefined) return 0;
  if (to === undefined) return from[1];
  const share = (seconds - from[0]) / (to[0] - from[0]);
  return from[1] + (to[1] - from[1]) * share * share * (3 - 2 * share);
}

type Visit = Readonly<{ search: string; hasPose: boolean; wasSeen: boolean; wantsStill: boolean }>;

export function shouldOpen({ search, hasPose, wasSeen, wantsStill }: Visit): boolean {
  return new URLSearchParams(search).has(REPLAY_KEY) || (!hasPose && !wasSeen && !wantsStill);
}

export type Opening = Readonly<{ isPlaying: () => boolean; advance: (seconds: number) => OpeningMoment; cancel: () => void }>;
type Eyes = Readonly<{ element: HTMLElement; onEnd: () => void }>;
const SKIPS = ["keydown", "pointerdown"] as const;

export function closeEyes({ element, onEnd }: Eyes): Opening {
  let elapsed = 0;
  let isPlaying = true;
  const cancel = (): void => {
    isPlaying = false;
    delete document.body.dataset["opening"];
    element.remove();
    for (const gesture of SKIPS) window.removeEventListener(gesture, skip);
  };
  const end = (): void => {
    if (!isPlaying) return;
    cancel();
    onEnd();
  };
  const skip = (): void => { if (elapsed > 0) end(); };
  document.body.dataset["opening"] = "yes";
  element.hidden = false;
  for (const gesture of SKIPS) window.addEventListener(gesture, skip);
  return {
    cancel,
    isPlaying: () => isPlaying,
    advance: (seconds) => {
      elapsed += seconds;
      const moment = openingAt(elapsed);
      for (const name of ["open", "blur", "glare", "haze"] as const) element.style.setProperty(`--${name}`, moment[name].toFixed(3));
      if (moment.isOver) end();
      return moment;
    },
  };
}
