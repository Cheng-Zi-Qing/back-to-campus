import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { Box3, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { createMeshKit } from "./meshKit";
import { facadeFrame, quadsGeometry, sweepGeometry, wallGeometry } from "./parts";

function facingArea(geometry: BufferGeometry, direction: Vector3): number {
  const position = geometry.getAttribute("position");
  const corner = (index: number) => new Vector3().fromBufferAttribute(position, index);
  let area = 0;
  for (let index = 0; index < position.count; index += 3) {
    const a = corner(index);
    const cross = corner(index + 1).sub(a).cross(corner(index + 2).sub(a));
    area += Math.max(0, cross.dot(direction)) / 2;
  }
  return area;
}

const SQUARE = [{ x: -5, z: -5 }, { x: 5, z: -5 }, { x: 5, z: 5 }, { x: -5, z: 5 }] as const;

describe("facadeFrame", () => {
  it("faces north for a wall walked from west to east", () => {
    const frame = facadeFrame({ x: 0, z: 0 }, { x: 10, z: 0 });
    const outward = new Vector3(0, 0, 1).transformDirection(frame.matrix);
    expect(outward.z).toBeCloseTo(-1);
    expect(frame.width).toBeCloseTo(10);
  });
});

describe("wallGeometry", () => {
  const front = new Vector3(0, 0, 1);

  it("cuts openings out of the front face", () => {
    const wall = wallGeometry({ width: 10, bottom: 0, top: 6, openings: [{ x: 5, bottom: 2, width: 1, height: 2 }], reveal: 0.3 });
    expect(facingArea(wall, front)).toBeCloseTo(58);
  });

  it("covers exactly the wall minus its openings for any row of windows", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 6 }), fc.double({ min: 0.3, max: 0.9, noNaN: true }), (count, size) => {
        const openings = Array.from({ length: count }, (_, index) => ({ x: index + 1, bottom: 1, width: size, height: 1.5 }));
        const wall = wallGeometry({ width: 8, bottom: 0, top: 4, openings, reveal: 0.2 });
        expect(facingArea(wall, front)).toBeCloseTo(32 - count * size * 1.5, 4);
      }),
    );
  });
});

describe("sweepGeometry", () => {
  it("wraps a closed footprint with mitred corners", () => {
    const box = new Box3().setFromBufferAttribute(
      sweepGeometry({ path: SQUARE, closed: true, profile: [{ out: 0, y: 0 }, { out: 0.5, y: 0 }, { out: 0.5, y: 1 }] }).getAttribute("position") as never,
    );
    expect(box.min.x).toBeCloseTo(-5.5);
    expect(box.max.z).toBeCloseTo(5.5);
    expect(box.max.y).toBeCloseTo(1);
  });

  it("faces outwards", () => {
    const band = sweepGeometry({ path: SQUARE, closed: true, profile: [{ out: 0, y: 0 }, { out: 0, y: 2 }] });
    expect(facingArea(band, new Vector3(0, 0, -1))).toBeCloseTo(20);
    expect(facingArea(band, new Vector3(1, 0, 0))).toBeCloseTo(20);
  });
});

describe("createMeshKit", () => {
  it("merges parts by material", () => {
    const kit = createMeshKit<"stone" | "glass">();
    const wall = () => wallGeometry({ width: 2, bottom: 0, top: 2, openings: [], reveal: 0 });
    kit.add("stone", wall());
    kit.add("stone", wall());
    kit.add("glass", wall());
    expect([...kit.build().keys()]).toEqual(["stone", "glass"]);
  });
});

describe("flat walls that stand at an angle", () => {
  it("keeps bricks their real width", () => {
    const kit = createMeshKit<"brick">(new Set(["brick"]));
    kit.add("brick", quadsGeometry([[[0, 0, 0], [3, 0, 3], [3, 1, 3], [0, 1, 0]]]));
    const uv = kit.build().get("brick")?.getAttribute("uv");
    const along = Array.from({ length: uv?.count ?? 0 }, (_, index) => uv?.getX(index) ?? 0);
    expect(Math.max(...along) - Math.min(...along)).toBeCloseTo(Math.hypot(3, 3), 5);
  });
});
