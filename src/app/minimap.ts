import { requirePresent } from "../invariant";
import { drawArrow, fitCanvas } from "./campusDrawing";
import type { CampusDrawing, Standing } from "./campusDrawing";
import { nearestNamed } from "./destinations";
import type { Destination } from "./destinations";
import type { NamedGround } from "../world/grounds";

const SEEN_METERS = 300;
const REDRAW_METERS = 0.4;
const REDRAW_RADIANS = 0.02;

export function createMinimap(button: HTMLElement, drawingNow: () => CampusDrawing, { destinations, grounds }: Readonly<{ destinations: readonly Destination[]; grounds: readonly NamedGround[] }>): (standing: Standing) => void {
  const canvas = requirePresent(button.querySelector("canvas"), "minimap canvas");
  const nearby = requirePresent(button.querySelector("#nearby"), "nearby label");
  let shown: Standing | undefined;
  let shownDrawing: CampusDrawing | undefined;
  canvas.addEventListener("contextrestored", () => { shown = undefined; });
  return (standing) => {
    const drawing = drawingNow();
    if (shown !== undefined && drawing === shownDrawing && Math.hypot(shown.x - standing.x, shown.z - standing.z) < REDRAW_METERS && Math.abs(shown.heading - standing.heading) < REDRAW_RADIANS) return;
    shown = standing;
    shownDrawing = drawing;
    const { draw, style } = drawing;
    const { context, size } = fitCanvas(canvas);
    draw(context, { x: standing.x, z: standing.z, scale: size.width / SEEN_METERS }, size);
    drawArrow(context, { left: size.width / 2, top: size.height / 2, heading: standing.heading, style });
    nearby.textContent = nearestNamed(destinations, standing, grounds)?.name ?? "";
  };
}
