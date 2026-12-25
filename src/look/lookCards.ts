import { otherLook } from "./look";
import type { Look } from "./look";

const pictures = import.meta.glob<string>("../../schools/*/look-*.webp", { query: "?url", import: "default", eager: true });

export function dealLookCards(button: HTMLElement, { look, schoolId }: Readonly<{ look: Look; schoolId: string }>): void {
  const cards = [look, otherLook(look)].flatMap((shown) => {
    const url = pictures[`../../schools/${schoolId}/look-${shown}.webp`];
    return url === undefined ? [] : [Object.assign(new Image(), { src: url, alt: "", draggable: false })];
  });
  if (cards.length === 2) button.replaceChildren(...cards);
}
