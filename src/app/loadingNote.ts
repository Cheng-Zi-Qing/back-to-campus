import type { Speaker, WordKey } from "./language";

const LONGEST_WAIT_MS = 100;

export type LoadingNote = Readonly<{ show: (step: WordKey) => Promise<void>; finish: () => void }>;

export function createLoadingNote(element: HTMLElement, { say }: Pick<Speaker, "say">): LoadingNote {
  return {
    show: (step) => {
      element.dataset["say"] = step;
      element.textContent = say(step);
      return painted();
    },
    finish: () => element.remove(),
  };
}

const painted = (): Promise<void> => new Promise((resolve) => {
  setTimeout(resolve, LONGEST_WAIT_MS);
  requestAnimationFrame(() => setTimeout(resolve));
});
