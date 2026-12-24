import { DirectionalLight, EquirectangularReflectionMapping, FogExp2, HemisphereLight, Vector3 } from "three";
import type { Scene, Texture, WebGLRenderer } from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { requirePresent } from "../invariant";
import { brightestDirection } from "../sunset/brightestDirection";
import { installSunsetHaze } from "../sunset/haze";
import { sunDirection as directionOf } from "../sunset/sunDirection";
import { SUN, SUN_ANGLES } from "../sunset/sunsetPalette";
import { createPhotographedDusk, createSunnyDome } from "./photographedSky";

export type TimeOfDay = "day" | "sunset";

const DAY = { sky: "/sky/kloppenheim_06_puresky.hdr", sunColor: 0xffebcf, sunIntensity: 4.7, skyIntensity: 0.5, exposure: 0.6, azimuthDegrees: 144, elevation: 0.731, haze: 0xb4cde6, hazeDensity: 0.0004, fill: { fromSky: 0x3f5f8c, fromGround: 0xb9ab90, intensity: 2.2 } } as const;
const SUNSET = { sunColor: 0xffcbb4, sunIntensity: 2.7, skyIntensity: 0.72, fill: { fromSky: 0xb9b2b4, fromGround: 0x55504e, intensity: 1.3 }, exposure: 1, lightElevationDegrees: 6, haze: 0x7f86b4, hazeDensity: 0.0007 } as const;
const SHADOW_RADIUS = 95;
const SUN_DISTANCE = 300;

export type Atmosphere = Readonly<{
  setTime: (time: TimeOfDay) => Promise<void>;
  update: (target: Vector3) => void;
  hideSky: () => void;
  sun: DirectionalLight;
  lightDirection: Vector3;
  visibleSun: Vector3;
}>;

export function createAtmosphere(scene: Scene, renderer: WebGLRenderer, pictures: Readonly<Record<TimeOfDay, Texture>>): Atmosphere {
  const sun = createShadowingSun();
  const lightDirection = new Vector3(0, 1, 0);
  const visibleSun = new Vector3(SUN.x, SUN.y, SUN.z);
  const sunsetSky = createPhotographedDusk(renderer, { picture: pictures.sunset, sun: SUN });
  const dayAzimuth = (DAY.azimuthDegrees * Math.PI) / 180;
  const dayFlat = Math.sqrt(1 - DAY.elevation ** 2);
  const daySun = { x: Math.sin(dayAzimuth) * dayFlat, y: DAY.elevation, z: -Math.cos(dayAzimuth) * dayFlat };
  const sunnyDome = createSunnyDome({ picture: pictures.day, sun: daySun });
  installSunsetHaze();
  const fillLight = new HemisphereLight();
  const setFill = ({ fromSky, fromGround, intensity }: typeof DAY.fill | typeof SUNSET.fill): void => {
    fillLight.color.set(fromSky);
    fillLight.groundColor.set(fromGround);
    fillLight.intensity = intensity;
  };
  scene.add(sun, sun.target, sunsetSky.dome, sunnyDome, fillLight);

  const setSunset = (): void => {
    const { x, y, z } = directionOf({ ...SUN_ANGLES, elevationDegrees: SUNSET.lightElevationDegrees });
    lightDirection.set(x, y, z);
    visibleSun.set(SUN.x, SUN.y, SUN.z);
    scene.background = null;
    scene.environment = sunsetSky.lighting;
    scene.environmentRotation.set(0, 0, 0);
    scene.environmentIntensity = SUNSET.skyIntensity;
    scene.fog = new FogExp2(SUNSET.haze, SUNSET.hazeDensity);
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
    const turn = Math.atan2(found.x, -found.z) - dayAzimuth;
    scene.background = null;
    scene.environment = sky;
    scene.environmentRotation.set(0, turn, 0);
    scene.environmentIntensity = DAY.skyIntensity;
    scene.fog = new FogExp2(DAY.haze, DAY.hazeDensity);
    renderer.toneMappingExposure = DAY.exposure;
    sun.color.set(DAY.sunColor);
    sun.intensity = DAY.sunIntensity;
    setFill(DAY.fill);
    lightDirection.set(daySun.x, daySun.y, daySun.z);
    visibleSun.copy(lightDirection);
  };
  return {
    sun,
    lightDirection,
    visibleSun,
    hideSky: () => {
      sunsetSky.dome.visible = false;
      sunnyDome.visible = false;
    },
    update: (target) => {
      sun.target.position.copy(target);
      sun.position.copy(target).addScaledVector(lightDirection, SUN_DISTANCE);
    },
    setTime: async (time) => {
      if (time === "sunset") setSunset();
      else await setDay();
      sunsetSky.dome.visible = time === "sunset";
      sunnyDome.visible = time === "day";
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
