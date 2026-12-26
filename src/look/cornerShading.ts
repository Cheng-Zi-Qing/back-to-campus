import { N8AOPass } from "n8ao";
import type { Camera, Scene } from "three";

export function createCornerShading(scene: Scene, camera: Camera): N8AOPass {
  const shading = new N8AOPass(scene, camera, 1, 1);
  Object.assign(shading.configuration, { aoRadius: 2.2, distanceFalloff: 0.6, intensity: 2.4, gammaCorrection: false, halfRes: true, transparencyAware: false });
  shading.autoDetectTransparency = false;
  return shading;
}
