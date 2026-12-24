import { MeshPhysicalMaterial } from "three";
import type { MeshPhysicalMaterialParameters } from "three";
import { WINDOW_GLASS } from "./windowLights";

const DOUBLE_PANE_MIRRORING = 0.155;
const SMOOTH = 0.07;

const iorMirroring = (share: number): number => (1 + Math.sqrt(share)) / (1 - Math.sqrt(share));

export const createWindowGlass = (look: MeshPhysicalMaterialParameters): MeshPhysicalMaterial =>
  new MeshPhysicalMaterial({ name: WINDOW_GLASS, roughness: SMOOTH, ior: iorMirroring(DOUBLE_PANE_MIRRORING), ...look });
