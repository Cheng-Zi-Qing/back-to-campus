import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, PlaneGeometry, RepeatWrapping, Vector3 } from "three";
import { Water } from "three/addons/objects/Water.js";
import { RIVER } from "../campus/riverside";
import { randomBetween } from "../random";
import type { Random } from "../random";
import { WATER_SURFACE_Y } from "../skater/skaterPhysics";
import { SUN } from "./sunsetPalette";

const RIPPLE_TEXTURE_SIZE = 256;
const RIPPLE_WAVE_COUNT = 36;
const RIPPLE_MAX_FREQUENCY = 22;
const RIPPLE_STEEPNESS = 0.075;
const RIVER_LENGTH = 3000;
const REFLECTION_SIZE = 1024;

type Ripple = Readonly<{ frequencyX: number; frequencyY: number; phase: number; slope: number }>;

export function createRiver(random: Random): Water {
  const river = new Water(new PlaneGeometry(RIVER.maxX - RIVER.minX + 2, RIVER_LENGTH), {
    textureWidth: REFLECTION_SIZE,
    textureHeight: REFLECTION_SIZE,
    waterNormals: createRippleNormals(random),
    sunDirection: new Vector3(SUN.x, SUN.y, SUN.z),
    sunColor: new Color(3.2, 1.35, 0.42),
    waterColor: new Color(0.02, 0.035, 0.055),
    distortionScale: 2.6,
    fog: true,
  });
  river.rotation.x = -Math.PI / 2;
  river.position.y = WATER_SURFACE_Y;
  river.material.uniforms["size"]!.value = 3.2;
  return river;
}

export function createRippleNormals(random: Random): DataTexture {
  const ripples = Array.from({ length: RIPPLE_WAVE_COUNT }, () => createRipple(random));
  const pixels = new Uint8Array(RIPPLE_TEXTURE_SIZE * RIPPLE_TEXTURE_SIZE * 4);
  for (let index = 0; index < RIPPLE_TEXTURE_SIZE * RIPPLE_TEXTURE_SIZE; index++) {
    const u = (index % RIPPLE_TEXTURE_SIZE) / RIPPLE_TEXTURE_SIZE;
    const v = Math.floor(index / RIPPLE_TEXTURE_SIZE) / RIPPLE_TEXTURE_SIZE;
    pixels.set(rippleNormalPixel(ripples, u, v), index * 4);
  }
  const texture = new DataTexture(pixels, RIPPLE_TEXTURE_SIZE, RIPPLE_TEXTURE_SIZE);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function createRipple(random: Random): Ripple {
  const angle = randomBetween(random, 0, Math.PI * 2);
  const frequency = randomBetween(random, 2, RIPPLE_MAX_FREQUENCY);
  return {
    frequencyX: Math.round(Math.cos(angle) * frequency),
    frequencyY: Math.round(Math.sin(angle) * frequency),
    phase: randomBetween(random, 0, Math.PI * 2),
    slope: RIPPLE_STEEPNESS * randomBetween(random, 0.5, 1),
  };
}

function rippleNormalPixel(ripples: readonly Ripple[], u: number, v: number): number[] {
  const slope = ripples.reduce(
    (sum, ripple) => {
      const angle = 2 * Math.PI * (ripple.frequencyX * u + ripple.frequencyY * v) + ripple.phase;
      const length = Math.hypot(ripple.frequencyX, ripple.frequencyY) || 1;
      const steepness = (Math.cos(angle) * ripple.slope) / length;
      return { x: sum.x + steepness * ripple.frequencyX, y: sum.y + steepness * ripple.frequencyY };
    },
    { x: 0, y: 0 },
  );
  const length = Math.hypot(slope.x, slope.y, 1);
  const encode = (component: number) => Math.round((component / length) * 127.5 + 127.5);
  return [encode(-slope.x), encode(-slope.y), encode(1), 255];
}
