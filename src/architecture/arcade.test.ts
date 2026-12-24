import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { addArcade } from "./arcade";
import type { ArchFill } from "./arcade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addPiercedScreen } from "./piercedScreen";

const FRAME = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });
const lookingInAt = (parts: ReadonlyMap<FacadeMaterial, Mesh["geometry"]>, along: number, height: number): FacadeMaterial | null => {
  const origin = new Vector3(along, height, 5).applyMatrix4(FRAME.matrix);
  const inward = new Vector3(0, 0, -1).transformDirection(FRAME.matrix);
  const hits = [...parts].flatMap(([material, geometry]) => new Raycaster(origin, inward).intersectObject(new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))).map(({ distance }) => ({ material, distance })));
  return hits.sort((a, b) => a.distance - b.distance)[0]?.material ?? null;
};
const arcadeWith = (fill: ArchFill) => {
  const kit = createMeshKit<FacadeMaterial>();
  addArcade(kit, FRAME, { material: "brick", bottom: 0, top: 5, depth: 0.4, arches: [{ x: 5, floor: 1, springing: 3, radius: 1 }], fill });
  return kit.build();
};

describe("addArcade", () => {
  it("lets you look through an open arch and not through the wall beside it", () => {
    const parts = arcadeWith("open");
    expect(lookingInAt(parts, 5.1, 2)).toBeNull();
    expect(lookingInAt(parts, 2, 2)).toBe("brick");
    expect(lookingInAt(parts, 5.1, 4.6)).toBe("brick");
  });

  it("closes a blind arch with the wall's own material", () => {
    expect(lookingInAt(arcadeWith("blind"), 5.1, 2)).toBe("brick");
  });

  it("puts glass between the bars of a glazed arch", () => {
    expect(lookingInAt(arcadeWith("glazed"), 5.2, 2.1)).toBe("glass");
  });
});

describe("addPiercedScreen", () => {
  it("leaves gaps between the bars and stays inside its own frame", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addPiercedScreen(kit, FRAME, { left: 4, right: 6, bottom: 0, top: 4, cell: 0.5, material: "terracotta", back: 0, front: 0.1 });
    const parts = kit.build();
    expect(lookingInAt(parts, 4.25, 0.25)).toBe("terracotta");
    expect(lookingInAt(parts, 4.25, 0.1)).toBeNull();
    const geometry = parts.get("terracotta");
    geometry?.computeBoundingBox();
    expect(geometry?.boundingBox?.max.y).toBeLessThan(4.1);
    expect(geometry?.boundingBox?.min.y).toBeGreaterThan(-0.1);
  });
});
