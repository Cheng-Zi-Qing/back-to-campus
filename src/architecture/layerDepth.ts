import { Mesh, ShaderChunk } from "three";
import type { Material, Object3D } from "three";
import { LAYER_NAME, pushedBackOf } from "./materialLayers";

type Seen = Readonly<{ near: number; far: number; distance: number; toward: number }>;

export const LAYER_STEP = 0.001;
const TOWARD = "LAYER_TOWARD";
const DIGITS = 6;

const SHIFT_GLSL = /* glsl */ `
#if defined( ${TOWARD} ) && defined( USE_REVERSED_DEPTH_BUFFER )
  float nearerView = mvPosition.z + ${TOWARD};
  if (nearerView < 0.0) gl_Position.z = (projectionMatrix[2][2] * nearerView + projectionMatrix[3][2]) * (mvPosition.z / nearerView);
#endif
`;

export const shiftedDepth = ({ near, far, distance, toward }: Seen): number => {
  const seenAt = distance - toward;
  return (near * (far - seenAt)) / ((far - near) * seenAt);
};

export function teachLayerDepth(): void {
  if (!ShaderChunk.project_vertex.includes(TOWARD)) ShaderChunk.project_vertex += SHIFT_GLSL;
}

export function settleByDistance(part: Object3D): void {
  part.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    for (const material of [child.material].flat() as Material[]) {
      const name: unknown = material.userData[LAYER_NAME];
      if (typeof name !== "string") continue;
      material.setValues({ polygonOffset: false });
      material.defines = { ...material.defines, [TOWARD]: (-pushedBackOf(name) * LAYER_STEP).toFixed(DIGITS) };
    }
  });
}
