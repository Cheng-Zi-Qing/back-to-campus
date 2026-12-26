import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { LAYER_STEP, settleByDistance, shiftedDepth } from "./layerDepth";
import { createParts } from "./partMeshes";

const EYE = { near: 0.2, far: 4000 };
const SMALLEST_STEP = 2 ** -24;
const GLASS_IN_FRONT = 0.04;

describe("materials that keep their order by a fixed distance", () => {
  it.each([5, 50, 300, 1200])("tells two layers apart at %i m by more than the depth picture can blur", (distance) => {
    const [front, back] = [shiftedDepth({ ...EYE, distance, toward: LAYER_STEP }), shiftedDepth({ ...EYE, distance, toward: 0 })];
    expect(front - back).toBeGreaterThan(2 * SMALLEST_STEP * back);
  });

  it.each([5, 50, 300, 1200])("never lets a wall swallow the glass that stands in front of it at %i m", (distance) => {
    const wall = shiftedDepth({ ...EYE, distance, toward: 5 * LAYER_STEP });
    expect(shiftedDepth({ ...EYE, distance: distance - GLASS_IN_FRONT, toward: -6 * LAYER_STEP })).toBeGreaterThan(wall);
  });

  it("moves the nearer layer closer to the eye and leaves out the push that grows with the distance", () => {
    const parts = createParts(new Map([["paleMetal", new BoxGeometry()], ["curtainGlass", new BoxGeometry()]] as const), { paleMetal: new MeshStandardMaterial(), curtainGlass: new MeshStandardMaterial() });
    settleByDistance(parts);
    const [metal, glass] = parts.children.map((child) => (child instanceof Mesh && child.material instanceof MeshStandardMaterial ? child.material : undefined));
    expect(Number(metal?.defines?.["LAYER_TOWARD"])).toBeGreaterThan(Number(glass?.defines?.["LAYER_TOWARD"]));
    expect([metal?.polygonOffset, glass?.polygonOffset]).toEqual([false, false]);
  });

  it("leaves meshes alone that are not made of layered parts", () => {
    const own = new MeshStandardMaterial({ polygonOffset: true, polygonOffsetUnits: 3 });
    settleByDistance(new Group().add(new Mesh(new BoxGeometry(), own)));
    expect(own.polygonOffsetUnits).toBe(3);
    expect(own.polygonOffset).toBe(true);
  });
});
