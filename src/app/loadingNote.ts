import { requirePresent } from "../invariant";
import type { Speaker, WordKey } from "./language";

const LONGEST_WAIT_MS = 100;
const COUNT_MS = 250;
const WORTH_TELLING = 1e6;
const FADE_MS = 700;
const REACHED: Partial<Record<WordKey, number>> = { layingGround: 0.6, raisingBuildings: 0.9, drawingFirstView: 1, openEyes: 1 };
const marks = import.meta.glob<string>("../../schools/*/logo.svg", { query: "?url", import: "default", eager: true });

export type LoadingNote = Readonly<{ show: (step: WordKey) => Promise<void>; finish: () => void; fail: () => void }>;

export function createLoadingNote(element: HTMLElement, { say, schoolId }: Pick<Speaker, "say"> & Readonly<{ schoolId: string }>): LoadingNote {
  const words = requirePresent(element.querySelector<HTMLElement>("p"), "words of the loading note");
  const count = requirePresent(element.querySelector("small"), "count of the loading note");
  const markUrl = marks[`../../schools/${schoolId}/logo.svg`];
  if (markUrl !== undefined) element.prepend(Object.assign(new Image(), { src: markUrl, alt: "", className: "loading-mark" }));
  const counting = setInterval(() => { count.textContent = downloaded() > WORTH_TELLING ? `${(downloaded() / 1e6).toFixed(1)} MB` : ""; }, COUNT_MS);
  let isFinished = false;
  const write = (step: WordKey): void => {
    words.dataset["say"] = step;
    words.textContent = say(step);
  };
  return {
    show: (step) => {
      write(step);
      element.style.setProperty("--reached", String(REACHED[step] ?? 0));
      return painted();
    },
    finish: () => {
      isFinished = true;
      clearInterval(counting);
      element.dataset["done"] = "yes";
      setTimeout(() => element.remove(), FADE_MS);
    },
    fail: () => {
      if (isFinished) return;
      clearInterval(counting);
      write("connectionLost");
      element.dataset["failed"] = "yes";
      element.addEventListener("click", () => window.location.reload());
    },
  };
}

const downloaded = (): number => performance.getEntriesByType("resource").reduce((sum, entry) => sum + (entry instanceof PerformanceResourceTiming ? entry.transferSize : 0), 0);

const painted = (): Promise<void> => new Promise((resolve) => {
  setTimeout(resolve, LONGEST_WAIT_MS);
  requestAnimationFrame(() => setTimeout(resolve));
});
