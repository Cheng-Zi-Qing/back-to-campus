import type { Speaker, WordKey } from "./language";

const LONGEST_WAIT_MS = 100;
const REACHED: Partial<Record<WordKey, number>> = { layingGround: 0.6, raisingBuildings: 0.9, drawingFirstView: 1 };

export type LoadingNote = Readonly<{ show: (step: WordKey) => Promise<void>; finish: () => void }>;

export function createLoadingNote(element: HTMLElement, { say }: Pick<Speaker, "say">): LoadingNote {
  return {
    show: (step) => {
      element.dataset["say"] = step;
      element.textContent = say(step);
      element.style.setProperty("--reached", String(REACHED[step] ?? 0));
      return painted();
    },
    finish: () => element.remove(),
  };
}

const painted = (): Promise<void> => new Promise((resolve) => {
  setTimeout(resolve, LONGEST_WAIT_MS);
  requestAnimationFrame(() => setTimeout(resolve));
});
