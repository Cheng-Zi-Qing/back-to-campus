import { BoxGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, Vector3 } from "three";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { trianglesBeside } from "./besideDecks";

const bridge = { kind: "path", width: 3, points: [{ x: 0, y: 4, z: 0 }, { x: 30, y: 4, z: 0 }] } as const;
const triangles = (part: Mesh): number => (part.geometry.index?.count ?? part.geometry.getAttribute("position").count) / 3;
const boxAt = (x: number, z: number): Mesh => {
  const box = new Mesh(new BoxGeometry(1, 3, 1), new MeshBasicMaterial());
  box.position.set(x, 5, z);
  const group = new Group().add(box);
  group.updateMatrixWorld();
  return box;
};
const meets = (part: Mesh, aside: number): number[] => new Raycaster(new Vector3(0, 5.3, aside), new Vector3(1, 0, 0), 0, 30).intersectObject(part, false).map(({ distance }) => distance);

describe("triangles beside a bridge", () => {
  it("drops what is far away and keeps what is near", () => {
    const [near, far] = [boxAt(10, 0), boxAt(10, 300)].map((part) => trianglesBeside([bridge], part));
    expect(near === undefined ? 0 : triangles(near as Mesh)).toBe(12);
    expect(far).toBeUndefined();
  });

  it("is hit by a ray along the bridge just where the whole thing is", () => {
    fc.assert(fc.property(fc.double({ min: -5, max: 35, noNaN: true }), fc.double({ min: -4, max: 4, noNaN: true }), fc.double({ min: -1.4, max: 1.4, noNaN: true }), (x, z, aside) => {
      const whole = boxAt(x, z);
      const part = trianglesBeside([bridge], whole);
      expect(part === undefined ? [] : meets(part as Mesh, aside)).toEqual(meets(whole, aside));
    }));
  });

  it("keeps a wall whose one triangle reaches across the bridge from far on both sides", () => {
    const wall = new Mesh(new PlaneGeometry(900, 40).rotateY(Math.PI / 2), new MeshBasicMaterial());
    wall.position.set(12, 0, 0);
    wall.updateMatrixWorld();
    expect(trianglesBeside([bridge], wall)).toBeDefined();
  });

  it("leaves copies drawn many times as they are", () => {
    const copies = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 3);
    expect(trianglesBeside([bridge], copies)).toBe(copies);
  });
});
