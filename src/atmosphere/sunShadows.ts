import { DirectionalLight, ShaderChunk, Vector3 } from "three";
import type { Scene } from "three";
import { requirePresent } from "../invariant";
import { FIGURE_SHADE_GLSL, letFigureShade } from "./figureShade";

type Layer = Readonly<{ radius: number; distance: number; pixels: number; normalBias: number; biasMeters: number }>;
export type SunShadows = Readonly<{ sun: DirectionalLight; follow: (viewer: Vector3, towardSun: Vector3, eye?: Vector3) => void; drawAgain: () => void; drawAlways: (isAlways: boolean) => void }>;

const NEAR: Layer = { radius: 95, distance: 900, pixels: 4096, normalBias: 0.06, biasMeters: 0.28 };
const FAR: Layer = { radius: 800, distance: 1500, pixels: 4096, normalBias: 0.3, biasMeters: 0.3 };
const UPWARD = new Vector3(0, 1, 0);
const DRAW_FAR_AGAIN_METERS = 200;
export const STEP_METERS = 4;
const JUMP_METERS = 8;
export const SETTLING_PICTURES = 60;
export const RESTING_PICTURES = 60;

const SUN_SHADOW = /* glsl */ `
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    ${FIGURE_SHADE_GLSL}
    #define SUN_LAYER( layer ) getShadow( directionalShadowMap[ layer ], directionalLightShadows[ layer ].shadowMapSize, directionalLightShadows[ layer ].shadowIntensity, directionalLightShadows[ layer ].shadowBias, directionalLightShadows[ layer ].shadowRadius, vDirectionalShadowCoord[ layer ] )
    float campusShadow() {
      #if NUM_DIR_LIGHT_SHADOWS > 1
        vec3 fromMiddle = abs(vDirectionalShadowCoord[0].xyz * 2.0 - 1.0);
        float farShare = smoothstep(0.82, 0.97, max(fromMiddle.x, max(fromMiddle.y, fromMiddle.z)));
        if (farShare <= 0.0) return SUN_LAYER(0);
        if (farShare >= 1.0) return SUN_LAYER(1);
        return mix(SUN_LAYER(0), SUN_LAYER(1), farShare);
      #else
        return SUN_LAYER(0);
      #endif
    }
    vec3 sunnedNormal = vec3( 0.0 );
    float sunShadow() {
      return campusShadow() * figureShade( vDirectionalShadowCoord[ 0 ].xyz, sunnedNormal );
    }
  #endif
`;

const SUN_LIGHT = /* glsl */ `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  DirectionalLight directionalLight = directionalLights[ 0 ];
  getDirectionalLightInfo( directionalLight, directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    sunnedNormal = inverseTransformDirection( geometryNormal, viewMatrix );
    directLight.color *= ( directLight.visible && receiveShadow ) ? sunShadow() : 1.0;
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
`;

const SUN_MASK = /* glsl */ `
  #if NUM_DIR_LIGHT_SHADOWS > 0
    shadow *= receiveShadow ? sunShadow() : 1.0;
  #endif
`;

export function withBlock(chunk: string, opening: string, block: string): string {
  const start = chunk.indexOf(opening);
  const rest = chunk.slice(start);
  const end = [...rest.matchAll(/^[ \t]*#(if|endif).*$/gm)].reduce<Readonly<{ depth: number; end: number | undefined }>>((found, line) => {
    if (found.end !== undefined) return found;
    const depth = found.depth + (line[1] === "if" ? 1 : -1);
    return { depth, end: depth === 0 ? line.index + line[0].length : undefined };
  }, { depth: 0, end: undefined }).end;
  if (start < 0) throw new Error(`three.js no longer has the block ${opening}`);
  return chunk.slice(0, start) + block + rest.slice(requirePresent(end, `end of the block ${opening}`));
}

function installSunShadow(): void {
  if (ShaderChunk.shadowmap_pars_fragment.includes(SUN_SHADOW)) return;
  ShaderChunk.shadowmap_pars_fragment += SUN_SHADOW;
  ShaderChunk.lights_fragment_begin = withBlock(ShaderChunk.lights_fragment_begin, "#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )", SUN_LIGHT);
  ShaderChunk.shadowmask_pars_fragment = withBlock(ShaderChunk.shadowmask_pars_fragment, "#if NUM_DIR_LIGHT_SHADOWS > 0", SUN_MASK);
}

export function createSunShadows(scene: Scene): SunShadows {
  installSunShadow();
  letFigureShade();
  const sun = createLayer(NEAR);
  const farSun = createLayer(FAR);
  farSun.intensity = 0;
  for (const { shadow } of [sun, farSun]) shadow.autoUpdate = false;
  scene.add(sun, sun.target, farSun, farSun.target);
  const [stoodAt, sawFrom] = [new Vector3(), new Vector3()];
  let isFarOutdated = true;
  let stillPictures = 0;
  const isNearOutdated = (viewer: Vector3, eye: Vector3): boolean => {
    const walked = Math.max(stoodAt.distanceTo(viewer), sawFrom.distanceTo(eye));
    if (walked > STEP_METERS) {
      stoodAt.copy(viewer);
      sawFrom.copy(eye);
      stillPictures = walked > JUMP_METERS ? 1 : SETTLING_PICTURES;
      return true;
    }
    stillPictures += 1;
    return stillPictures <= SETTLING_PICTURES || (stillPictures - SETTLING_PICTURES) % RESTING_PICTURES === 0;
  };
  return {
    sun,
    drawAgain: () => {
      isFarOutdated = true;
      stillPictures = 0;
      sun.shadow.needsUpdate = true;
    },
    drawAlways: (isAlways) => {
      sun.shadow.autoUpdate = isAlways;
      stillPictures = 0;
      sun.shadow.needsUpdate = true;
    },
    follow: (viewer, towardSun, eye = viewer) => {
      if (isNearOutdated(viewer, eye)) sun.shadow.needsUpdate = true;
      aim(sun, NEAR, stoodAt, towardSun);
      alignToPixels(sun, NEAR, towardSun);
      if (!isFarOutdated && farSun.target.position.distanceTo(viewer) < DRAW_FAR_AGAIN_METERS) return;
      isFarOutdated = false;
      aim(farSun, FAR, viewer, towardSun);
      farSun.shadow.needsUpdate = true;
    },
  };
}

function createLayer({ radius, distance, pixels, normalBias, biasMeters }: Layer): DirectionalLight {
  const light = new DirectionalLight();
  light.castShadow = true;
  light.shadow.mapSize.set(pixels, pixels);
  light.shadow.normalBias = normalBias;
  light.shadow.bias = -biasMeters / (distance * 2);
  Object.assign(light.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 1, far: distance * 2 });
  return light;
}

function aim(light: DirectionalLight, { distance }: Layer, viewer: Vector3, towardSun: Vector3): void {
  light.target.position.copy(viewer);
  light.position.copy(viewer).addScaledVector(towardSun, distance);
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();
}

function alignToPixels({ position, shadow: { camera } }: DirectionalLight, { radius, pixels }: Layer, towardSun: Vector3): void {
  const across = UPWARD.clone().cross(towardSun).normalize();
  const along = towardSun.clone().cross(across);
  const pixel = (radius * 2) / pixels;
  const shiftOn = (axis: Vector3): number => Math.round(position.dot(axis) / pixel) * pixel - position.dot(axis);
  const [right, up] = [shiftOn(across), shiftOn(along)];
  Object.assign(camera, { left: right - radius, right: right + radius, top: up + radius, bottom: up - radius });
  camera.updateProjectionMatrix();
}
