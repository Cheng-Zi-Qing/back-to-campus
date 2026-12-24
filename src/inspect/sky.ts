import { DataUtils, FogExp2, HalfFloatType, MathUtils, PerspectiveCamera, RGBAFormat, Vector3, WebGLRenderTarget } from "three";
import type { Object3D, Scene, WebGLRenderer } from "three";

export type SkySample = Readonly<{ red: number; green: number; blue: number; degreesFromSun: number; elevation: number }>;
export type SkyMoment = Readonly<{ sun: number; samples: readonly SkySample[] }>;
export type Haze = Readonly<{ density: number; height: number }>;
type Sky = Readonly<{ scene: Scene; sun: Vector3; blow: (seconds: number) => void }>;

const DOME_NAMES = ["DrawnSky", "PhotographedSky"];
const VIEW = { across: 48, up: 24, fov: 50, pitch: MathUtils.degToRad(26) } as const;
const HEADINGS = [0, 1, 2, 3].map((quarter) => (quarter * Math.PI) / 2);
const SUN_VIEW = { pixels: 5, fov: 0.8 } as const;

const isDome = (item: Object3D): boolean => "material" in item && DOME_NAMES.includes((item.material as { name: string }).name);

function pixelsSeen(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, size: Readonly<{ width: number; height: number }>): number[][] {
  const target = new WebGLRenderTarget(size.width, size.height, { type: HalfFloatType, format: RGBAFormat });
  const before = renderer.getRenderTarget();
  const raw = new Uint16Array(size.width * size.height * 4);
  camera.updateMatrixWorld();
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(target, 0, 0, size.width, size.height, raw);
  renderer.setRenderTarget(before);
  target.dispose();
  return Array.from({ length: size.width * size.height }, (_, pixel) => [0, 1, 2].map((channel) => DataUtils.fromHalfFloat(raw[pixel * 4 + channel] ?? 0)));
}

function samplesToward(renderer: WebGLRenderer, { scene, sun }: Sky, heading: number): SkySample[] {
  const camera = new PerspectiveCamera(VIEW.fov, VIEW.across / VIEW.up, 0.1, 10_000);
  camera.rotation.set(VIEW.pitch, heading, 0, "YXZ");
  const seen = pixelsSeen(renderer, scene, camera, { width: VIEW.across, height: VIEW.up });
  return seen.map(([red = 0, green = 0, blue = 0], pixel) => {
    const across = (((pixel % VIEW.across) + 0.5) / VIEW.across) * 2 - 1;
    const up = ((Math.floor(pixel / VIEW.across) + 0.5) / VIEW.up) * 2 - 1;
    const ray = new Vector3(across, up, 0.5).unproject(camera).normalize();
    return { red, green, blue, degreesFromSun: MathUtils.radToDeg(ray.angleTo(sun)), elevation: MathUtils.radToDeg(Math.asin(ray.y)) };
  });
}

function brightnessOfSun(renderer: WebGLRenderer, { scene, sun }: Sky): number {
  const camera = new PerspectiveCamera(SUN_VIEW.fov, 1, 0.1, 10_000);
  camera.lookAt(sun);
  const seen = pixelsSeen(renderer, scene, camera, { width: SUN_VIEW.pixels, height: SUN_VIEW.pixels });
  return seen.reduce((sum, [red = 0, green = 0, blue = 0]) => sum + (red + green + blue) / 3, 0) / seen.length;
}

export function skyAt(renderer: WebGLRenderer, sky: Sky, seconds: number): SkyMoment {
  const hidden = sky.scene.children.filter((item) => item.visible && !isDome(item));
  for (const item of hidden) item.visible = false;
  sky.blow(seconds);
  const moment = { sun: brightnessOfSun(renderer, sky), samples: HEADINGS.flatMap((heading) => samplesToward(renderer, sky, heading)) };
  for (const item of hidden) item.visible = true;
  return moment;
}

export function skyInMirrors(renderer: WebGLRenderer, sky: Sky): Readonly<{ seen: readonly SkySample[]; mirrored: readonly SkySample[] }> {
  const { scene } = sky;
  const shown = scene.children.filter((item) => item.visible);
  const others = shown.filter((item) => !isDome(item));
  const before = { background: scene.background, turn: scene.backgroundRotation.clone() };
  const lookAround = (): SkySample[] => HEADINGS.flatMap((heading) => samplesToward(renderer, sky, heading));
  for (const item of others) item.visible = false;
  sky.blow(0);
  const seen = lookAround();
  for (const item of shown) item.visible = false;
  scene.background = scene.environment;
  scene.backgroundRotation.copy(scene.environmentRotation);
  const mirrored = lookAround();
  scene.background = before.background;
  scene.backgroundRotation.copy(before.turn);
  for (const item of shown) item.visible = true;
  return { seen, mirrored };
}

export const hazeOf = (scene: Scene, height: number): Haze => ({ density: scene.fog instanceof FogExp2 ? scene.fog.density : 0, height });
