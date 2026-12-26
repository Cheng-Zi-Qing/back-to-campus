import { Mesh, ShaderChunk } from "three";
import type { Material, Object3D } from "three";
import { LAYER_NAME, LAYER_STEP, pushedBackOf } from "./materialLayers";

export { LAYER_STEP };

type Seen = Readonly<{ near: number; far: number; distance: number; toward: number }>;

const TOWARD = "LAYER_TOWARD";
const DIGITS = 6;

const SHIFT_GLSL = /* glsl */ `
#if defined( ${TOWARD} ) && defined( USE_REVERSED_DEPTH_BUFFER )
  vec3 layerNormal = normal;
  #ifdef USE_INSTANCING
    layerNormal = mat3( instanceMatrix ) * layerNormal;
  #endif
  layerNormal = normalize( normalMatrix * layerNormal );
  mvPosition.xyz -= layerNormal * sign( dot( layerNormal, mvPosition.xyz ) ) * ${TOWARD};
  gl_Position = projectionMatrix * mvPosition;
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
