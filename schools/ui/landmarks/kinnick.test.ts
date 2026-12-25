import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildKinnick, KINNICK_IDS, KINNICK_SIGNS, kinnickWalls } from "./kinnick";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const own = buildings.filter(({ id }) => KINNICK_IDS.some((known) => known === id));
const parts = buildKinnick();
const steps = new Mesh(parts.get("concrete"), new MeshBasicMaterial({ side: DoubleSide }));
const stepAt = (x: number, z: number): number => new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(steps)[0]?.point.y ?? Number.NaN;
const isWalled = (x: number, z: number): boolean => kinnickWalls.some((ring) => isInsideRing(ring, x, z));

const LASER = [
  [-1176, 300, 14], [-1196, 300, 5.2], [-1166, 340, 19], [-1300, 300, 10.7], [-1285, 270, 4.2],
  [-1282, 205, 26], [-1210, 205, 25], [-1240, 215, 12], [-1240, 224, 3.2], [-1300, 217, 24],
  [-1245, 372, 2.6], [-1245, 380, 5.4], [-1245, 400, 13.3], [-1245, 412, 17.9], [-1300, 395, 16],
] as const;

describe("Kinnick Stadium", () => {
  it("marks all six buildings as crafted on the map", () => {
    expect(own.map(({ isLandmark }) => isLandmark)).toEqual([true, true, true, true, true, true]);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it.each(LASER)("has its rows at the laser height at %d, %d", (x, z, y) => {
    expect(Math.abs(stepAt(x, z) - y)).toBeLessThan(0.9);
  });

  it("leaves the field and the corner entrances open to a walker", () => {
    for (const [x, z] of [[-1240, 295], [-1262, 240], [-1214, 350], [-1240, 355], [-1186, 372]] as const) expect(isWalled(x, z)).toBe(false);
  });

  it("blocks a walker on the stands and in the press box", () => {
    for (const [x, z] of [[-1190, 300], [-1300, 300], [-1240, 205], [-1240, 375], [-1240, 405], [-1333, 300]] as const) expect(isWalled(x, z)).toBe(true);
  });

  it("lets the eye go deep into the east gateways instead of ending on a flat dark panel", () => {
    const everything = [...parts.values()].map((geometry) => new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide })));
    const [hit] = new Raycaster(new Vector3(-1150, 12, 337.8), new Vector3(-1, 0, 0)).intersectObjects(everything);
    expect(hit?.distance).toBeGreaterThan(10 + 7);
  });

  it("puts the name over the arches on the south side", () => {
    const [name] = KINNICK_SIGNS;
    expect(name?.lines[0]?.text).toBe("KINNICK STADIUM");
    expect(name?.matrix.elements[14]).toBeGreaterThan(422);
    expect(name?.matrix.elements[10]).toBeCloseTo(1);
  });
});
