import { DirectionalLight, EquirectangularReflectionMapping, FogExp2, HemisphereLight, Vector3 } from "three";
import type { Mesh, Scene, Texture, WebGLRenderer } from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { requirePresent } from "../invariant";
import { brightestDirection } from "../sunset/brightestDirection";
import { sunDirection } from "../sunset/sunDirection";
import { passingClouds } from "./cloudDrift";
import { bakeLighting, createPhotographedDome } from "./photographedSky";
import { installRadialFog } from "./radialFog";
import { WEATHER } from "./weather";
import type { TimeOfDay, Weather } from "./weather";

const DAY_LIGHTING_URL = "/sky/kloppenheim_06_puresky.hdr";
const SHADOW_RADIUS = 95;
const SUN_DISTANCE = 300;

export type Atmosphere = Readonly<{
  setTime: (time: TimeOfDay) => Promise<void>;
  update: (target: Vector3) => void;
  hideSky: () => void;
  dimBy: (share: number) => void;
  blow: (seconds: number) => void;
  sun: DirectionalLight;
  lightDirection: Vector3;
  visibleSun: Vector3;
}>;

export function createAtmosphere(scene: Scene, renderer: WebGLRenderer, pictures: Readonly<Record<TimeOfDay, Texture>>): Atmosphere {
  const sun = createShadowingSun();
  const lightDirection = new Vector3(0, 1, 0);
  const visibleSun = new Vector3(0, 1, 0);
  const drift = { value: 0 };
  const before = { value: 0 };
  const beforeShare = { value: 0 };
  const domeOf = (time: TimeOfDay): Mesh => createPhotographedDome(time, { picture: pictures[time], sun: sunDirection(WEATHER[time].visibleSun), sunAcross: WEATHER[time].sky.sunAcross, clouds: { uDrift: drift, uBefore: before, uBeforeShare: beforeShare } });
  const domes = { day: domeOf("day"), sunset: domeOf("sunset") };
  const duskLighting = bakeLighting(renderer, domeOf("sunset"));
  const fillLight = new HemisphereLight();
  installRadialFog();
  scene.add(sun, sun.target, domes.day, domes.sunset, fillLight);

  const shine = ({ sun: { color, intensity, elevationDegrees }, visibleSun: seen, fill, skyIntensity, exposure, haze }: Weather): void => {
    visibleSun.copy(sunDirection(seen));
    lightDirection.copy(sunDirection({ ...seen, elevationDegrees }));
    sun.color.set(color);
    sun.intensity = intensity;
    fillLight.color.set(fill.fromSky);
    fillLight.groundColor.set(fill.fromGround);
    fillLight.intensity = fill.intensity;
    scene.background = null;
    scene.environmentIntensity = skyIntensity;
    scene.fog = new FogExp2(haze.color, haze.density);
    renderer.toneMappingExposure = exposure;
  };
  const showDome = (shown: TimeOfDay | undefined): void => {
    domes.day.visible = shown === "day";
    domes.sunset.visible = shown === "sunset";
  };
  return {
    sun,
    lightDirection,
    visibleSun,
    hideSky: () => showDome(undefined),
    dimBy: (share) => {
      sun.intensity *= share;
      fillLight.intensity *= share;
      scene.environmentIntensity *= share;
    },
    blow: (seconds) => {
      const passing = passingClouds(seconds);
      drift.value = passing.drift;
      before.value = passing.before;
      beforeShare.value = passing.beforeShare;
    },
    update: (target) => {
      sun.target.position.copy(target);
      sun.position.copy(target).addScaledVector(lightDirection, SUN_DISTANCE);
    },
    setTime: async (time) => {
      const { lighting, turn } = time === "day" ? await loadDayLighting() : { lighting: duskLighting, turn: 0 };
      scene.environment = lighting;
      scene.environmentRotation.set(0, turn, 0);
      shine(WEATHER[time]);
      showDome(time);
    },
  };
}

async function loadDayLighting(): Promise<Readonly<{ lighting: Texture; turn: number }>> {
  const lighting = await new HDRLoader().loadAsync(DAY_LIGHTING_URL);
  lighting.mapping = EquirectangularReflectionMapping;
  const { data, width, height } = lighting.image;
  const found = brightestDirection({ data: requirePresent(data, "panorama pixels"), width, height });
  return { lighting, turn: Math.atan2(found.x, -found.z) - (WEATHER.day.visibleSun.azimuthDegrees * Math.PI) / 180 };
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
