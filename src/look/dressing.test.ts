import { BoxGeometry, Group, Mesh, MeshLambertMaterial, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { dressIn } from "./dressing";

const box = new BoxGeometry();

describe("dressing the campus in a look", () => {
  it("reaches every material, also in lists and groups", () => {
    const materials = [new MeshStandardMaterial(), new MeshLambertMaterial(), new MeshStandardMaterial()] as const;
    const inner = new Group().add(new Mesh(box, [materials[1], materials[2]]));
    dressIn("drawn", new Group().add(new Mesh(box, materials[0]), inner));
    expect(materials.every(({ defines }) => defines !== undefined && "DRAWN" in defines)).toBe(true);
  });

  it("comes off again and keeps what the material had before", () => {
    const material = new MeshStandardMaterial();
    const before = { ...material.defines };
    const mesh = new Mesh(box, material);
    dressIn("drawn", mesh);
    dressIn("real", mesh);
    expect(material.defines).toEqual(before);
  });

  it("does not make shaders compile again when nothing changes", () => {
    const material = new MeshStandardMaterial();
    const mesh = new Mesh(box, material);
    dressIn("drawn", mesh);
    const { version } = material;
    dressIn("drawn", mesh);
    expect(material.version).toBe(version);
  });
});
