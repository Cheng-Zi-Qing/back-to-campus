import { ShapeUtils, Vector2 } from "three";
import type { PlanPoint } from "../../architecture/parts";
import { requirePresent } from "../../invariant";
import type { Mass } from "./massing";
import type { Corners, Spot, Writers } from "./meshWriter";
import { tintOf } from "./meshWriter";

export function undersideTriangles(outline: readonly PlanPoint[], height: number): Corners[] {
  const contour = outline.map(({ x, z }) => new Vector2(x, z));
  return ShapeUtils.triangulateShape(contour, []).map((triangle) => {
    const spotAt = (corner: number): Spot => {
      const { x, y } = requirePresent(contour[triangle[corner] ?? -1], "outline corner");
      return [x, height, y];
    };
    return lookingDown([spotAt(0), spotAt(1), spotAt(2)]);
  });
}

function lookingDown([a, b, c]: readonly [Spot, Spot, Spot]): Corners {
  const isDown = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) > 0;
  return isDown ? [a, b, c, a] : [a, c, b, a];
}

export function writeUnderside(writers: Writers, { sides, recipe, bottom }: Mass): void {
  const tint = tintOf(recipe.tint);
  for (const corners of undersideTriangles(sides.map(({ to }) => to), bottom)) {
    const [a, b, c, d] = corners;
    writers[recipe.wall].quad(corners, tint, [planUv(a), planUv(b), planUv(c), planUv(d)]);
  }
}

const planUv = ([x, , z]: Spot): readonly [number, number] => [x, z];
