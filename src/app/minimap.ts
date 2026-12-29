import { requirePresent } from "../invariant";
import { drawArrow, fitCanvas } from "./campusDrawing";
import type { CampusDrawing, Standing } from "./campusDrawing";
import { nearestNamed } from "./destinations";
import type { Destination } from "./destinations";
import type { NamedGround } from "../world/grounds";

const REDRAW_METERS = 0.4;
const REDRAW_RADIANS = 0.02;

export function createMinimap(button: HTMLElement, drawingNow: () => CampusDrawing, { destinations, grounds, reachNow }: Readonly<{ destinations: readonly Destination[]; grounds: readonly NamedGround[]; reachNow: () => number }>): (standing: Standing) => void {
  const canvas = requirePresent(button.querySelector("canvas"), "minimap canvas");
  const nearby = requirePresent(button.querySelector("#nearby"), "nearby label");
  let shown: Standing | undefined;
  let shownDrawing: CampusDrawing | undefined;
  let shownReach = 0;
  canvas.addEventListener("contextrestored", () => { shown = undefined; });
  return (standing) => {
    const [drawing, reach] = [drawingNow(), reachNow()];
    if (shown !== undefined && drawing === shownDrawing && reach === shownReach && Math.hypot(shown.x - standing.x, shown.z - standing.z) < REDRAW_METERS && Math.abs(shown.heading - standing.heading) < REDRAW_RADIANS) return;
    shown = standing;
    shownDrawing = drawing;
    shownReach = reach;
    const { draw, style } = drawing;
    const { context, size } = fitCanvas(canvas);
    draw(context, { x: standing.x, z: standing.z, scale: size.width / reach }, size);
    drawArrow(context, { left: size.width / 2, top: size.height / 2, heading: standing.heading, style });
    nearby.textContent = nearestNamed(destinations, standing, grounds)?.name ?? "";
  };
}
