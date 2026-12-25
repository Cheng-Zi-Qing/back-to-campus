import { Color, DoubleSide, MeshStandardMaterial } from "three";
import type { Surface } from "./loadSurface";

export function tiledMaterial({ color, normal, gain, tileMeters }: Surface): MeshStandardMaterial {
  for (const texture of [color, normal]) texture.repeat.setScalar(1 / tileMeters);
  return new MeshStandardMaterial({ map: color, normalMap: normal, color: new Color(gain.x, gain.y, gain.z), roughness: 0.92, side: DoubleSide });
}
