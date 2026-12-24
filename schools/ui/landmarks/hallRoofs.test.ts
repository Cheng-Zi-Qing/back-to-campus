import { Mesh, MeshBasicMaterial, DoubleSide, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { buildHallRoofs, HALL_ROOFS, JESSUP_ID, MACBRIDE_ID, MACLEAN_ID, SCHAEFFER_ID } from "./hallRoofs";

const HIGH = 60;
const SLACK = 0.45;

const SCANNED = [
  ["Jessup Hall", JESSUP_ID, [[-29.2, -60, 18.2], [-34, -60, 17.4], [-20, -60, 16.3], [-29, -97.5, 16.4]]],
  ["MacLean Hall", MACLEAN_ID, [[-33, 57, 18.2], [-38, 57, 17.2], [-33, 32, 16.3]]],
  ["Macbride Hall", MACBRIDE_ID, [[40, -74, 19.8], [33, -74, 17], [28, -91, 18.3], [54, -41, 17.8], [28, -66, 18.2]]],
  ["Schaeffer Hall", SCHAEFFER_ID, [[38.8, 72, 17.4], [28, 41, 17.1], [28, 90, 17.1], [28, 66, 16.8]]],
] as const;

describe("roofs of the four Pentacrest halls", () => {
  it.each(SCANNED)("%s rises like the laser scan", (_, id, spots) => {
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const meshes = [...buildHallRoofs(id).values()].map((geometry) => new Mesh(geometry, material));
    for (const [x, z, height] of spots) {
      const hit = new Raycaster(new Vector3(x, HIGH, z), new Vector3(0, -1, 0)).intersectObjects(meshes)[0];
      expect(Math.abs((hit?.point.y ?? 0) - height), `${x},${z}: ${hit?.point.y}`).toBeLessThan(SLACK);
    }
  });

  it("covers every hall", () => {
    expect([...HALL_ROOFS.keys()].sort()).toEqual([JESSUP_ID, MACBRIDE_ID, MACLEAN_ID, SCHAEFFER_ID].sort());
  });
});
