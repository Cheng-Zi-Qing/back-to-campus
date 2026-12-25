import { Mesh } from "three";
import type { Material, Object3D } from "three";
import type { Look } from "./look";

const DRAWN = "DRAWN";

export function dressIn(look: Look, root: Object3D): void {
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    for (const material of [part.material as Material | Material[]].flat()) dressMaterial(look, material);
  });
}

function dressMaterial(look: Look, material: Material): void {
  const { [DRAWN]: drawn, ...plain } = material.defines ?? {};
  if ((drawn !== undefined) === (look === "drawn")) return;
  material.defines = look === "drawn" ? { ...plain, [DRAWN]: "" } : plain;
  material.needsUpdate = true;
}
