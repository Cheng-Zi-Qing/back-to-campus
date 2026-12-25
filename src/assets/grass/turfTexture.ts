import type { ColorRepresentation, Texture } from "three";
import { MeshStandardMaterial, NoColorSpace, RepeatWrapping, Vector2 } from "three";
import { drawTexture } from "../../campus/canvasTextures";
import { randomBetween } from "../../random";
import type { Random } from "../../random";

const PIXELS = 1024;
const FIBERS = 52000;
const CRUMBS = 9000;
const EDGE = 32;
const MIDDLE_GRAY = 128;
const TILE_METERS = 2;
const TILE_GLSL = TILE_METERS.toFixed(2);
const SHADE = { darkest: 0.3, range: 1.4 } as const;
const RELIEF = 2.2;
const FRAY_METERS = 0.05;
const SPOT_GLSL = "varying vec2 vTurfSpot;";
const COLOR_GLSL = /* glsl */ `#ifdef USE_MAP
vec2 turfFray = vec2(texture2D(uTurfFibers, vTurfSpot / ${TILE_GLSL}).g, texture2D(uTurfFibers, vTurfSpot.yx / ${TILE_GLSL} + 0.37).g) - 0.5;
diffuseColor *= texture2D(map, vMapUv + ${FRAY_METERS.toFixed(3)} * turfFray * uTurfMapPerMeter);
#endif
diffuseColor.rgb *= ${SHADE.darkest.toFixed(2)} + ${SHADE.range.toFixed(2)} * texture2D(uTurfFibers, vTurfSpot / ${TILE_GLSL}).g;`;
const RELIEF_GLSL = /* glsl */ `#include <normal_fragment_begin>
vec2 turfAt = vTurfSpot / ${TILE_GLSL};
vec2 turfStep = vec2(1.0 / ${PIXELS}.0, 0.0);
float turfEast = texture2D(uTurfFibers, turfAt + turfStep.xy).g - texture2D(uTurfFibers, turfAt - turfStep.xy).g;
float turfSouth = texture2D(uTurfFibers, turfAt + turfStep.yx).g - texture2D(uTurfFibers, turfAt - turfStep.yx).g;
normal = normalize(normal - ${RELIEF.toFixed(2)} * (viewMatrix * vec4(turfEast, 0.0, turfSouth, 0.0)).xyz);`;
type TurfPaint = Readonly<{ map?: Texture; color?: ColorRepresentation; mapMeters?: readonly [number, number] }>;

export function createTurfMaterial(fibers: Texture, { mapMeters = [1, 1], ...paint }: TurfPaint): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ ...paint, roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTurfFibers: { value: fibers }, uTurfMapPerMeter: { value: new Vector2(1 / mapMeters[0], 1 / mapMeters[1]) } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SPOT_GLSL}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTurfSpot = (modelMatrix * vec4(position, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${SPOT_GLSL}\nuniform sampler2D uTurfFibers;\nuniform vec2 uTurfMapPerMeter;`)
      .replace("#include <map_fragment>", COLOR_GLSL)
      .replace("#include <normal_fragment_begin>", RELIEF_GLSL);
  };
  return material;
}

export function createTurfTexture(random: Random): Texture {
  const texture = drawTexture(PIXELS, PIXELS, (context) => {
    context.fillStyle = gray(MIDDLE_GRAY - 34);
    context.fillRect(0, 0, PIXELS, PIXELS);
    context.fillStyle = gray(28);
    for (let crumb = 0; crumb < CRUMBS; crumb++) {
      const [x, y] = [random() * PIXELS, random() * PIXELS];
      for (const [shiftX, shiftY] of wraps(x, y)) context.fillRect(x + shiftX, y + shiftY, 2, 2);
    }
    context.lineCap = "round";
    for (let fiber = 0; fiber < FIBERS; fiber++) {
      const [x, y, angle] = [random() * PIXELS, random() * PIXELS, random() * Math.PI * 2];
      const length = randomBetween(random, 9, 22);
      context.strokeStyle = gray(MIDDLE_GRAY + randomBetween(random, -46, 70) * (0.5 + (0.5 * fiber) / FIBERS));
      context.lineWidth = randomBetween(random, 1.2, 2.2);
      for (const [shiftX, shiftY] of wraps(x, y)) {
        context.beginPath();
        context.moveTo(x + shiftX, y + shiftY);
        context.lineTo(x + shiftX + Math.cos(angle) * length, y + shiftY + Math.sin(angle) * length);
        context.stroke();
      }
    }
  });
  texture.colorSpace = NoColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 16;
  return texture;
}

const wraps = (x: number, y: number): readonly (readonly [number, number])[] => [
  [0, 0],
  ...(x < EDGE ? [[PIXELS, 0] as const] : []),
  ...(x > PIXELS - EDGE ? [[-PIXELS, 0] as const] : []),
  ...(y < EDGE ? [[0, PIXELS] as const] : []),
  ...(y > PIXELS - EDGE ? [[0, -PIXELS] as const] : []),
];
const gray = (level: number): string => `rgb(${Math.round(level)} ${Math.round(level)} ${Math.round(level)})`;
