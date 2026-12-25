import { BoxGeometry, Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { createParts } from "./partMeshes";

const parts = new Map([["stone", new BoxGeometry()], ["windowGlass", new BoxGeometry()], ["canopyGlass", new BoxGeometry()]] as const);
const materials = {
  stone: new MeshStandardMaterial(),
  windowGlass: new MeshStandardMaterial({ color: 0x18222a }),
  canopyGlass: new MeshStandardMaterial({ transparent: true, opacity: 0.3 }),
};
const meshOf = (name: keyof typeof materials): Mesh => createParts(parts, materials).children.find((child): child is Mesh => child instanceof Mesh && child.material === materials[name]) ?? new Mesh();

describe("meshes made from building parts", () => {
  it("stops sunlight at windows, so it never shines through a whole building", () => {
    expect(meshOf("windowGlass").castShadow).toBe(true);
    expect(meshOf("stone").castShadow).toBe(true);
  });

  it("lets sunlight through glass one can see through", () => {
    expect(meshOf("canopyGlass").castShadow).toBe(false);
  });

  it("names every part after its material, so a check can say what it hit", () => {
    expect(createParts(parts, materials).children.map(({ name }) => name)).toEqual(["stone", "windowGlass", "canopyGlass"]);
  });

  it("lets every part receive shadows", () => {
    expect(createParts(parts, materials).children.every(({ receiveShadow }) => receiveShadow)).toBe(true);
  });
});
