import { DoubleSide, FloatType, NearestFilter, OrthographicCamera, ShaderMaterial, WebGLRenderTarget } from "three";
import type { Object3D, Scene, WebGLRenderer } from "three";

export type Patch = Readonly<{ west: number; east: number; north: number; south: number }>;
const HIGHEST = 200;
const DEPTH = 400;
const NOTHING = -999;
const VERTEX = `varying float vHeight;
void main() {
  vec4 local = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  local = instanceMatrix * local;
  #endif
  vec4 world = modelMatrix * local;
  vHeight = world.y;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const FRAGMENT = "varying float vHeight; void main() { gl_FragColor = vec4(vHeight, 0.0, 0.0, 1.0); }";

export function heightsFromAbove(renderer: WebGLRenderer, { scene, solids, patch, cellsPerMeter }: Readonly<{ scene: Scene; solids: ReadonlySet<Object3D>; patch: Patch; cellsPerMeter: number }>): number[] {
  const { west, east, north, south } = patch;
  const [columns, rows] = [Math.round((east - west) * cellsPerMeter), Math.round((south - north) * cellsPerMeter)];
  const camera = new OrthographicCamera(-(east - west) / 2, (east - west) / 2, (south - north) / 2, -(south - north) / 2, 0, DEPTH);
  camera.position.set((west + east) / 2, HIGHEST, (north + south) / 2);
  camera.rotation.set(-Math.PI / 2, 0, 0);
  camera.updateMatrixWorld();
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
  return Array.from({ length: rows * columns }, (_, index) => {
    const at = ((rows - 1 - Math.floor(index / columns)) * columns + (index % columns)) * 4;
    return pixels[at + 3] === 0 ? NOTHING : Math.round((pixels[at] ?? NOTHING) * 100) / 100;
  });
}
