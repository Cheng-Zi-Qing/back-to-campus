import { describe, expect, it } from "vitest";
import { addBayWall } from "./bayWall";
import type { FacadeMaterial } from "./facade";
import { addGarageEntrance } from "./garageEntrance";
import { createMeshKit } from "./meshKit";
import { createOpeningProbe } from "./openingProbe";
import { facadeFrame } from "./parts";

const frame = facadeFrame({ x: 0, z: -12 }, { x: 0, z: 0 });
const mouth = { x: 6, width: 7, floor: 0, top: 2.5 } as const;

describe("a garage entrance in a wall with courses", () => {
  const kit = createMeshKit<FacadeMaterial>();
  addBayWall(kit, frame, {
    bays: [], rows: [], foot: -1, top: 8, stone: "castStone", frameMaterial: "steel", pilaster: { bottom: 3, top: 8, out: 0.2, width: 0.5 },
    courses: [{ bottom: 2.5, top: 3, out: 0.36 }, { bottom: -1, top: 2.4, out: 0.36 }],
    gateways: [{ x: mouth.x, bottom: mouth.floor, width: mouth.width, height: mouth.top - mouth.floor }],
  });
  addGarageEntrance(kit, frame, { ...mouth, face: 0.36, stone: "castStone", beamBottom: 2.2, clearanceBarAt: 6 });
  const probe = createOpeningProbe(kit.build());

  it("lets a car in as wide and high as asked", () => {
    const { depth, width, headroom } = probe({ x: 0, z: -6, inward: [-1, 0], floor: 0 });
    expect(depth).toBeGreaterThan(8);
    expect(width).toBeCloseTo(mouth.width, 1);
    expect(headroom).toBeGreaterThan(2.3);
  });

  it("keeps the wall whole beside the opening", () => {
    expect(probe({ x: 0, z: -1, inward: [-1, 0], floor: 0 }).depth).toBeLessThan(0);
  });
});
