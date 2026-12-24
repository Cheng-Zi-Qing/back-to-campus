import * as fc from "fast-check";
import { Vector3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { createMeshKit } from "./meshKit";
import { sweepGeometry } from "./parts";

const WALL = [{ out: 0, y: 0 }, { out: 0, y: 2 }] as const;
const RADIUS = 6;
const arc = (segments: number, sweep: number): { x: number; z: number }[] =>
  Array.from({ length: segments + 1 }, (_, index) => ({ x: Math.cos((sweep * index) / segments) * RADIUS, z: Math.sin((sweep * index) / segments) * RADIUS }));
const vertices = (geometry: BufferGeometry, name: string): Vector3[] => {
  const attribute = geometry.getAttribute(name);
  return Array.from({ length: attribute.count }, (_, index) => new Vector3(attribute.getX(index), attribute.getY(index), attribute.itemSize > 2 ? attribute.getZ(index) : 0));
};

describe("sweeping along a curve", () => {
  it("shades a finely divided arc as one round surface", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 12, max: 60 }), (segments) => {
        const wall = sweepGeometry({ path: arc(segments, Math.PI), closed: false, profile: WALL });
        const normals = vertices(wall, "normal");
        vertices(wall, "position").forEach(({ x, z }, index) => {
          if (Math.abs(z) < 1e-6) return;
          expect(Math.abs((normals[index]?.dot(new Vector3(x, 0, z)) ?? 0) / RADIUS)).toBeCloseTo(1, 4);
        });
      }),
    );
  });

  it("keeps a real corner sharp", () => {
    const wall = sweepGeometry({ path: [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 4 }], closed: false, profile: WALL });
    for (const { x, z } of vertices(wall, "normal")) expect(Math.max(Math.abs(x), Math.abs(z))).toBeCloseTo(1);
  });

  it("lays stone courses along the curve without stretching or jumps", () => {
    const kit = createMeshKit<"stone">();
    kit.add("stone", sweepGeometry({ path: arc(24, Math.PI), closed: false, profile: WALL }));
    const along = vertices(kit.build().get("stone") as BufferGeometry, "uv").map(({ x }) => x);
    const chord = 2 * RADIUS * Math.sin(Math.PI / 48);
    for (let quad = 0; quad < along.length; quad += 6) {
      const own = along.slice(quad, quad + 6);
      expect(Math.max(...own) - Math.min(...own)).toBeCloseTo(chord, 4);
    }
    expect(Math.max(...along) - Math.min(...along)).toBeCloseTo(chord * 24, 3);
  });
});
