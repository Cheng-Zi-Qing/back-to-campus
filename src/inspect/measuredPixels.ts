import { DoubleSide, FloatType, NearestFilter, ShaderMaterial, WebGLRenderTarget } from "three";
import type { Camera, Object3D, Scene, WebGLRenderer } from "three";

export type MeasuredPixel = Readonly<{ height: number; distance: number }>;
type Shot = Readonly<{ scene: Scene; solids: ReadonlySet<Object3D>; camera: Camera; columns: number; rows: number }>;
const VERTEX = `varying float vHeight;
varying float vDistance;
void main() {
  vec4 local = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  local = instanceMatrix * local;
  #endif
  vec4 world = modelMatrix * local;
  vec4 seen = viewMatrix * world;
  vHeight = world.y;
  vDistance = -seen.z;
  gl_Position = projectionMatrix * seen;
}`;
const FRAGMENT = "varying float vHeight; varying float vDistance; void main() { gl_FragColor = vec4(vHeight, vDistance, 0.0, 1.0); }";

export function measurePixels(renderer: WebGLRenderer, { scene, solids, camera, columns, rows }: Shot): (column: number, row: number) => MeasuredPixel | undefined {
  const target = new WebGLRenderTarget(columns, rows, { type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter });
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide });
  const before = { background: scene.background, override: scene.overrideMaterial, seen: scene.children.map((child) => [child, child.visible] as const), clear: renderer.getClearAlpha() };
  for (const child of scene.children) child.visible = solids.has(child);
  Object.assign(scene, { background: null, overrideMaterial: material });
  const pixels = new Float32Array(columns * rows * 4);
  renderer.setRenderTarget(target);
  renderer.setClearAlpha(0);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(target, 0, 0, columns, rows, pixels);
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(before.clear);
  Object.assign(scene, { background: before.background, overrideMaterial: before.override });
  for (const [child, wasSeen] of before.seen) child.visible = wasSeen;
  target.dispose();
  material.dispose();
  return (column, row) => {
    const at = ((rows - 1 - row) * columns + column) * 4;
    const [height, distance, , isDrawn] = pixels.subarray(at, at + 4);
    return height === undefined || distance === undefined || !isDrawn ? undefined : { height, distance };
  };
}
