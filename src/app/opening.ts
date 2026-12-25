export type OpeningMoment = Readonly<{ open: number; blur: number; glare: number; lift: number; isOver: boolean }>;
type Key = readonly [second: number, value: number];

export const OPENING_SECONDS = 8.5;
const EYELIDS: readonly Key[] = [[0, 0], [1.4, 0], [2.1, 0.3], [2.5, 0.04], [2.9, 0.04], [3.6, 0.55], [3.95, 0.12], [4.9, 1], [OPENING_SECONDS, 1]];
const BLUR: readonly Key[] = [[0, 1], [3.6, 0.75], [6, 0], [OPENING_SECONDS, 0]];
const GLARE: readonly Key[] = [[0, 1], [3.6, 0.7], [6.4, 0], [OPENING_SECONDS, 0]];
const LIFT: readonly Key[] = [[0, 0.62], [4.4, 0.58], [8.2, 0], [OPENING_SECONDS, 0]];
const REPLAY_KEY = "opening";

export function openingAt(clock: number): OpeningMoment {
  const seconds = Math.max(0, clock);
  return { open: valueAt(EYELIDS, seconds), blur: valueAt(BLUR, seconds), glare: valueAt(GLARE, seconds), lift: valueAt(LIFT, seconds), isOver: seconds >= OPENING_SECONDS };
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

export type Opening = Readonly<{ isPlaying: () => boolean; advance: (seconds: number) => OpeningMoment }>;
type Eyes = Readonly<{ element: HTMLElement; onEnd: () => void }>;

export function playOpening({ element, onEnd }: Eyes): Opening {
  let elapsed = 0;
  let isPlaying = true;
  const end = (): void => {
    if (!isPlaying) return;
    isPlaying = false;
    delete document.body.dataset["opening"];
    element.remove();
    onEnd();
  };
  document.body.dataset["opening"] = "yes";
  element.hidden = false;
  for (const gesture of ["keydown", "pointerdown"] as const) window.addEventListener(gesture, end, { once: true });
  return {
    isPlaying: () => isPlaying,
    advance: (seconds) => {
      elapsed += seconds;
      const moment = openingAt(elapsed);
      for (const [name, value] of Object.entries({ open: moment.open, blur: moment.blur, glare: moment.glare })) element.style.setProperty(`--${name}`, value.toFixed(3));
      if (moment.isOver) end();
      return moment;
    },
  };
}
