import { Mesh, MeshStandardMaterial } from "three";
import type { Material, Object3D } from "three";
import { WINDOW_GLASS } from "../architecture/windowLights";

const GLOW = { dark: 0x000000, marked: 0xff00ff } as const;
const STRENGTH = 3;
export type PaneMark = keyof typeof GLOW | "as it is";

export function createPaneMarks(scene: Object3D, bloom: { enabled: boolean }): (mark: PaneMark) => void {
  const kept = new Map<MeshStandardMaterial, Readonly<{ color: number; strength: number }>>();
  let hadBloom: boolean | undefined;
  const restore = (): void => {
    for (const [glass, { color, strength }] of kept) {
      glass.emissive.setHex(color);
      glass.emissiveIntensity = strength;
    }
    kept.clear();
    bloom.enabled = hadBloom ?? bloom.enabled;
    hadBloom = undefined;
  };
  const glow = (color: number): void => scene.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    for (const material of [part.material as Material | Material[]].flat()) {
      if (!(material instanceof MeshStandardMaterial) || material.name !== WINDOW_GLASS) continue;
      if (!kept.has(material)) kept.set(material, { color: material.emissive.getHex(), strength: material.emissiveIntensity });
      material.emissive.setHex(color);
      material.emissiveIntensity = STRENGTH;
    }
  });
  return (mark) => {
    if (mark === "as it is") return restore();
    hadBloom ??= bloom.enabled;
    bloom.enabled = false;
    glow(GLOW[mark]);
  };
}
