import { DirectionalLight, EquirectangularReflectionMapping, FogExp2, HemisphereLight, Vector3 } from "three";
import type { Scene, WebGLRenderer } from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { requirePresent } from "../invariant";
import { brightestDirection } from "../sunset/brightestDirection";
import { createSunsetHaze, installSunsetHaze } from "../sunset/haze";
import { sunDirection as directionOf } from "../sunset/sunDirection";
import { SUN, SUN_ANGLES } from "../sunset/sunsetPalette";
import type { Random } from "../random";
import { createScatteredSky } from "./scatteredSky";

export type TimeOfDay = "day" | "sunset";

const DAY = { sky: "/sky/kloppenheim_06_puresky.hdr", sunColor: 0xffefd6, sunIntensity: 6.2, skyIntensity: 0.6, backgroundIntensity: 0.78, exposure: 0.62, azimuthDegrees: 222, elevation: 0.55, haze: 0xb9c6d2, hazeDensity: 0.0004, fill: { fromSky: 0x000000, fromGround: 0xd6c6ac, intensity: 4.6 } } as const;
const SUNSET = { sunColor: 0xffb887, sunIntensity: 3.4, skyIntensity: 1.05, fill: { fromSky: 0x8ea6d6, fromGround: 0x4c4a40, intensity: 0.75 }, exposure: 1, lightElevationDegrees: 6, scatteringElevationDegrees: 0.6, cloudSunElevationDegrees: -0.4, hazeDensity: 0.0009, cloudCover: 0.6, discColor: [60, 26, 7] } as const;
const SHADOW_RADIUS = 95;
const SUN_DISTANCE = 300;

export type Atmosphere = Readonly<{
  setTime: (time: TimeOfDay) => Promise<void>;
  update: (target: Vector3, elapsedSeconds: number) => void;
  sun: DirectionalLight;
  lightDirection: Vector3;
  visibleSun: Vector3;
}>;

export function createAtmosphere(scene: Scene, renderer: WebGLRenderer, random: Random): Atmosphere {
  const sun = createShadowingSun();
  const lightDirection = new Vector3(0, 1, 0);
  const visibleSun = new Vector3(SUN.x, SUN.y, SUN.z);
  const sunsetSky = createScatteredSky(renderer, {
    sunSeen: SUN,
    sunLow: directionOf({ ...SUN_ANGLES, elevationDegrees: SUNSET.scatteringElevationDegrees }),
    sunOnClouds: directionOf({ ...SUN_ANGLES, elevationDegrees: SUNSET.cloudSunElevationDegrees }),
    cloudCover: SUNSET.cloudCover,
    discColor: SUNSET.discColor,
    random,
  });
  installSunsetHaze(sunsetSky.horizon);
  const fillLight = new HemisphereLight();
  const setFill = ({ fromSky, fromGround, intensity }: typeof DAY.fill | typeof SUNSET.fill): void => {
    fillLight.color.set(fromSky);
    fillLight.groundColor.set(fromGround);
    fillLight.intensity = intensity;
  };
  scene.add(sun, sun.target, sunsetSky.dome, fillLight);

  const setSunset = (): void => {
    const { x, y, z } = directionOf({ ...SUN_ANGLES, elevationDegrees: SUNSET.lightElevationDegrees });
    lightDirection.set(x, y, z);
    visibleSun.set(SUN.x, SUN.y, SUN.z);
    scene.background = null;
    scene.environment = sunsetSky.lighting;
    scene.environmentRotation.set(0, 0, 0);
    scene.environmentIntensity = SUNSET.skyIntensity;
    scene.fog = createSunsetHaze(SUNSET.hazeDensity);
    renderer.toneMappingExposure = SUNSET.exposure;
    sun.color.set(SUNSET.sunColor);
    sun.intensity = SUNSET.sunIntensity;
    setFill(SUNSET.fill);
  };
  const setDay = async (): Promise<void> => {
    const sky = await new HDRLoader().loadAsync(DAY.sky);
    sky.mapping = EquirectangularReflectionMapping;
    const { image } = sky;
    const found = brightestDirection({ data: requirePresent(image.data, "panorama pixels"), width: image.width, height: image.height });
    const azimuth = (DAY.azimuthDegrees * Math.PI) / 180;
    const turn = Math.atan2(found.x, -found.z) - azimuth;
    scene.background = sky;
    scene.environment = sky;
    scene.backgroundRotation.set(0, turn, 0);
    scene.environmentRotation.set(0, turn, 0);
    scene.environmentIntensity = DAY.skyIntensity;
    scene.fog = new FogExp2(DAY.haze, DAY.hazeDensity);
    renderer.toneMappingExposure = DAY.exposure;
    sun.color.set(DAY.sunColor);
    sun.intensity = DAY.sunIntensity;
    setFill(DAY.fill);
    const flat = Math.sqrt(1 - DAY.elevation ** 2);
    lightDirection.set(Math.sin(azimuth) * flat, DAY.elevation, -Math.cos(azimuth) * flat);
    visibleSun.copy(lightDirection);
  };
  return {
    sun,
    lightDirection,
    visibleSun,
    update: (target, elapsedSeconds) => {
      if (sunsetSky.dome.visible) sunsetSky.advance(elapsedSeconds);
      sun.target.position.copy(target);
      sun.position.copy(target).addScaledVector(lightDirection, SUN_DISTANCE);
    },
    setTime: async (time) => {
      if (time === "sunset") setSunset();
      else await setDay();
      sunsetSky.dome.visible = time === "sunset";
      scene.backgroundIntensity = time === "day" ? DAY.backgroundIntensity : 1;
    },
  };
}

function createShadowingSun(): DirectionalLight {
  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.normalBias = 0.06;
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -SHADOW_RADIUS, right: SHADOW_RADIUS, top: SHADOW_RADIUS, bottom: -SHADOW_RADIUS, near: 1, far: 700 });
  return sun;
}
