import { DirectionalLight, FogExp2, HemisphereLight, Vector3 } from "three";
import type { Mesh, Scene, Texture, WebGLRenderer } from "three";
import type { Look } from "../look/look";
import { sunDirection } from "../sunset/sunDirection";
import { requirePresent } from "../invariant";
import { passingClouds } from "./cloudDrift";
import { bakeLighting, createPhotographedDome } from "./photographedSky";
import { installRadialFog } from "./radialFog";
import { WEATHER, weatherOf } from "./weather";
import type { TimeOfDay, Weather } from "./weather";

const SHADOW_RADIUS = 95;
const SUN_DISTANCE = 300;

export type Atmosphere = Readonly<{
  addTime: (time: TimeOfDay, picture: Texture) => void;
  rebakeLight: () => void;
  setTime: (time: TimeOfDay, look?: Look) => void;
  update: (target: Vector3) => void;
  hideSky: () => void;
  dimBy: (share: number) => void;
  blow: (seconds: number) => void;
  sun: DirectionalLight;
  lightDirection: Vector3;
  visibleSun: Vector3;
}>;

export function createAtmosphere(scene: Scene, renderer: WebGLRenderer): Atmosphere {
  const sun = createShadowingSun();
  const lightDirection = new Vector3(0, 1, 0);
  const visibleSun = new Vector3(0, 1, 0);
  const drift = { value: 0 };
  const before = { value: 0 };
  const beforeShare = { value: 0 };
  const domeOf = (time: TimeOfDay, picture: Texture): Mesh => createPhotographedDome(time, { picture, sun: sunDirection(WEATHER[time].visibleSun), sunAcross: WEATHER[time].sky.sunAcross, clouds: { uDrift: drift, uBefore: before, uBeforeShare: beforeShare } });
  const skies = new Map<TimeOfDay, Readonly<{ dome: Mesh; bake: () => Texture; lighting: Texture }>>();
  const fillLight = new HemisphereLight();
  installRadialFog();
  scene.add(sun, sun.target, fillLight);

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
    for (const [time, { dome }] of skies) dome.visible = time === shown;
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
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
    },
    addTime: (time, picture) => {
      const dome = domeOf(time, picture);
      dome.visible = false;
      scene.add(dome);
      const bake = (): Texture => bakeLighting(renderer, domeOf(time, picture));
      skies.set(time, { dome, bake, lighting: bake() });
    },
    rebakeLight: () => {
      for (const [time, sky] of [...skies]) skies.set(time, { ...sky, lighting: sky.bake() });
    },
    setTime: (time, look = "real") => {
      scene.environment = requirePresent(skies.get(time), `sky of ${time}`).lighting;
      shine(weatherOf(look)[time]);
      showDome(time);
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
