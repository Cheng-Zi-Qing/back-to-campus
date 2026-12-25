import { Group, Mesh } from "three";
import type { BufferGeometry, Material } from "three";
import { inFirmLayer } from "./materialLayers";

export function createParts<Name extends string>(parts: ReadonlyMap<Name, BufferGeometry>, materials: Readonly<Record<Name, Material>>): Group {
  const group = new Group();
  for (const [name, geometry] of parts) {
    const mesh = new Mesh(geometry, inFirmLayer(name, materials[name]));
    mesh.name = name;
    mesh.castShadow = !materials[name].transparent;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
