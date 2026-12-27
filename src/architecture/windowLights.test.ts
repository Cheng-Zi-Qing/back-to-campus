import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture } from "three";
import { describe, expect, it } from "vitest";
import { ROOM_SURFACE, WINDOW_GLASS, createWindowLights } from "./windowLights";

const wallOf = (name: string): Group => new Group().add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name, map: new Texture() })));

describe("glass that is lit from the rooms behind it", () => {
  it("refuses a pattern on window glass, because the rooms take the place of its measure in meters", () => {
    expect(() => createWindowLights().addToBuildings(wallOf(WINDOW_GLASS))).toThrow("cannot carry a pattern");
  });

  it("leaves the pattern of a lit surface in its own size", () => {
    const wall = wallOf(ROOM_SURFACE);
    const mesh = wall.children[0] as Mesh;
    const { geometry } = mesh;
    createWindowLights().addToBuildings(wall);
    expect(mesh.geometry).toBe(geometry);
  });
});
