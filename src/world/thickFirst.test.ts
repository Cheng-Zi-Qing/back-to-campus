import { BoxGeometry } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { createMeshKit } from "../architecture/meshKit";
import { drawAsSeenFrom, thicknessOf } from "./thickFirst";

const BOX_CORNERS = 36;
const kit = createMeshKit<"stone">();
kit.add("stone", new BoxGeometry(0.05, 2, 0.05));
kit.add("stone", new BoxGeometry(20, 8, 0.4));
kit.add("stone", new BoxGeometry(5, 0.3, 0.3));
const wall = kit.build().get("stone") as BufferGeometry;
const drawnFrom = (meters: number, geometry = wall): number => {
  drawAsSeenFrom(geometry, meters);
  return geometry.drawRange.count;
};

describe("parts too thin to be seen", () => {
  it("are as thick as their middle side: a bar is thin, a wall is not", () => {
    expect(thicknessOf(new BoxGeometry(0.05, 2, 0.05))).toBeCloseTo(0.05);
    expect(thicknessOf(new BoxGeometry(20, 8, 0.4))).toBeCloseTo(8);
  });

  it("are left out one after the other on the way out, and come back on the way in", () => {
    expect(drawnFrom(10)).toBe(BOX_CORNERS * 3);
    expect(drawnFrom(400)).toBe(BOX_CORNERS * 2);
    expect(drawnFrom(2000)).toBe(BOX_CORNERS);
    expect(drawnFrom(10)).toBe(BOX_CORNERS * 3);
  });

  it("begin with the thickest, so that what is left out is always the thin rest", () => {
    wall.computeBoundingBox();
    const first = Array.from({ length: BOX_CORNERS }, (_, corner) => Math.abs(wall.getAttribute("position").getX(corner)));
    expect(Math.max(...first)).toBe(10);
  });

  it("are all drawn when a geometry was put together some other way", () => {
    expect(drawnFrom(5000, new BoxGeometry(0.1, 0.1, 0.1))).toBe(Number.POSITIVE_INFINITY);
    const cut = wall.clone().setAttribute("position", new BoxGeometry(1, 1, 1).getAttribute("position"));
    expect(drawnFrom(5000, cut)).toBe(Number.POSITIVE_INFINITY);
  });
});
