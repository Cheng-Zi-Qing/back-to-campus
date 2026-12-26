import { translatePage } from "../app/language";
import type { Speaker } from "../app/language";
import type { Look } from "./look";
import { dealLookCards } from "./lookCards";

export type LookButton = Readonly<{ element: HTMLElement; look: () => Look; show: (next: Look) => void }>;

export function createLookButton(element: HTMLElement, { first, schoolId, speaker }: Readonly<{ first: Look; schoolId: string; speaker: Speaker }>): LookButton {
  let look = first;
  const show = (next: Look): void => {
    look = next;
    document.body.dataset["look"] = look;
    dealLookCards(element, { look, schoolId });
    element.dataset["sayLabel"] = look === "drawn" ? "realLook" : "drawnLook";
    translatePage(document, speaker);
  };
  show(first);
  return { element, look: () => look, show };
}
