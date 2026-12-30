import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { gabledWallGeometry } from "./gabledWall";

const profile = [[0, 6], [5, 9], [10, 6]] as const;
const wall = { profile, foot: 1, reveal: 0.2 } as const;

const frontArea = (openings: Parameters<typeof gabledWallGeometry>[0]["openings"], rounds: Parameters<typeof gabledWallGeometry>[0]["rounds"] = []): number => {
  const position = gabledWallGeometry({ ...wall, openings, rounds }).getAttribute("position");
  const corner = (index: number): Vector3 => new Vector3().fromBufferAttribute(position, index);
  return Array.from({ length: position.count / 3 }, (_, index) => {
    const [a, b, c] = [corner(index * 3), corner(index * 3 + 1), corner(index * 3 + 2)];
    const cross = b.sub(a).cross(c.sub(a));
    return [a, b, c].every(({ z }) => z === 0) || cross.z > Math.hypot(cross.x, cross.y) ? cross.z / 2 : 0;
  }).reduce((sum, part) => sum + part, 0);
};

describe("a wall that ends in a gable", () => {
  it("fills the space between its foot and its slopes and faces outward", () => {
    expect(frontArea([])).toBeCloseTo(10 * 5 + 10 * 3 / 2, 3);
  });

  it("leaves out windows, also above the eaves, and round ones", () => {
    const attic = { x: 5, bottom: 6.5, width: 1, height: 1.2 };
    expect(frontArea([attic])).toBeCloseTo(65 - 1.2, 3);
    expect(frontArea([], [{ x: 5, y: 7, radius: 0.5 }])).toBeCloseTo(65 - Math.PI * 0.25, 1);
  });

  it("goes back at every opening as deep as the reveal", () => {
    const geometry = gabledWallGeometry({ ...wall, openings: [{ x: 5, bottom: 2, width: 1, height: 2 }] });
    geometry.computeBoundingBox();
    expect(geometry.boundingBox?.min.z).toBeCloseTo(-0.2);
    expect(geometry.boundingBox?.max.z).toBeCloseTo(0);
  });

  it("refuses an opening that cuts its slope", () => {
    expect(() => gabledWallGeometry({ ...wall, openings: [{ x: 1, bottom: 5, width: 1, height: 2 }] })).toThrow("slope");
  });
});
