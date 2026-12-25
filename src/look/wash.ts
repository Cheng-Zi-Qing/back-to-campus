import type { Look } from "./look";

const WASH_MS = 820;
const LIFT_MS = 520;
export type Wash = Readonly<{ lift: () => void }>;
const LAYERS: Readonly<Record<Look, readonly string[]>> = {
  drawn: ["#f3b562", "#58b4c2", "#cfe9e4"],
  real: ["#e3b341", "#4a4032", "#0d0c0a"],
};

export async function washInto(look: Look, from: Element): Promise<Wash> {
  const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (isStill) return { lift: () => undefined };
  const { left, top, width, height } = from.getBoundingClientRect();
  const wash = document.createElement("div");
  wash.className = "wash";
  wash.style.setProperty("--from", `${left + width / 2}px ${top + height / 2}px`);
  wash.append(...LAYERS[look].map((color) => {
    const layer = document.createElement("i");
    layer.style.background = color;
    return layer;
  }));
  document.body.append(wash);
  await new Promise((resolve) => { setTimeout(resolve, WASH_MS); });
  return { lift: () => { void wash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: LIFT_MS, easing: "ease-out", fill: "forwards" }).finished.then(() => wash.remove()); } };
}
