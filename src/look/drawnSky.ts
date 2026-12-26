import { Color, FogExp2 } from "three";
import type { Scene, Texture, Vector3 } from "three";
import { pictureAddress } from "../assets/pictureAddress";
import { driftOnArrival, roamingDrift } from "../atmosphere/cloudDrift";
import { createSkyDome } from "../atmosphere/skyDome";
import { sunTurn } from "../atmosphere/skyPanorama";
import { WEATHER } from "../atmosphere/weather";
import type { TimeOfDay } from "../atmosphere/weather";

export const PAINTED_CLOUDS_URL = pictureAddress("/sky/painted_cumulus.jpg");

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTop, uLow, uCloud, uCloudShade, uGlow, uSunColor;
  uniform float uBrightness, uGlowReach, uLowSun;
  uniform vec3 uLit[5], uShaded[5];
  const int STEPS = 7;

  vec3 cloudTone(float light, vec3 bright) {
    vec3 body = mix(uCloudShade, bright, smoothstep(0.1, 0.5, light));
    return mix(body, uSunColor, smoothstep(0.5, 0.9, light) * 0.7);
  }

  float partedAt(vec3 ray, float painted) {
    vec3 sun = normalize(uSun);
    float across = acos(clamp(dot(normalize(ray.xz), normalize(sun.xz)), -1.0, 1.0));
    float above = (asin(clamp(ray.y, -1.0, 1.0)) - asin(sun.y)) * 1.7;
    float ragged = (painted - 0.5) * 0.16;
    float opening = mix(0.45, 1.0, uLowSun);
    return smoothstep(0.2, 0.52, length(vec2(across, above)) / opening + ragged);
  }

  float coverAlong(vec3 ray) {
    vec4 clouds = panoramaAlong(ray, 1.0);
    return smoothstep(0.06, 0.92, clouds.g) * partedAt(ray, clouds.r);
  }

  vec3 alongStops(vec3 stops[5], float share) {
    float at = clamp(share, 0.0, 1.0) * 4.0;
    vec3 tone = mix(stops[0], stops[1], smoothstep(0.0, 1.0, at));
    tone = mix(tone, stops[2], smoothstep(1.0, 2.0, at));
    tone = mix(tone, stops[3], smoothstep(2.0, 3.0, at));
    return mix(tone, stops[4], smoothstep(3.0, 4.0, at));
  }

  vec3 lowSunTone(vec3 toward, float painted) {
    vec3 sun = normalize(uSun);
    float facing = dot(toward, sun);
    float apart = acos(clamp(facing, -1.0, 1.0)) / 3.14159265;
    vec3 sunward = normalize(sun - toward * facing + vec3(0.0, 1e-4, 0.0));
    float between = 0.0;
    for (int index = 1; index <= STEPS; index++) {
      float reach = float(index) / float(STEPS);
      between += coverAlong(normalize(toward + sunward * 0.3 * reach * reach)) * (1.25 - reach);
    }
    float open = exp(-0.42 * between);
    float backlit = smoothstep(0.6, 0.15, apart);
    float light = mix(0.35 + 0.65 * open, open, backlit);
    light = clamp(mix(light, max(painted, 0.45), mix(0.42, 0.3, backlit)), 0.0, 1.0);
    return mix(alongStops(uShaded, apart), alongStops(uLit, apart), smoothstep(0.38, 0.95, light));
  }

  void main() {
    vec3 toward = normalize(vRay);
    float rise = max(toward.y, 0.0);
    vec3 sky = mix(uLow, uTop, smoothstep(0.0, 0.42, rise));
    float band = glowOf(toward, 9.0, 4.0) * uGlowReach;
    sky = mix(sky, uGlow, band);
    float nearSun = dot(toward, normalize(uSun));
    sky = mix(sky, uSunColor, pow(max(nearSun, 0.0), 60.0) * 0.3);
    sky = mix(sky, uSunColor * 1.8, smoothstep(0.99978, 0.99986, nearSun));
    vec4 clouds = panoramaAlong(toward, 1.0);
    float cover = coverAlong(toward) * smoothstep(0.005, 0.05, toward.y);
    vec3 tone = uLowSun > 0.5 ? lowSunTone(toward, clouds.r) : cloudTone(clouds.r, mix(uCloud, uGlow, band));
    sky = mix(sky, tone, cover);
    gl_FragColor = vec4(sky * uBrightness, 1.0);
  }
`;

const fiveColors = (): Color[] => Array.from({ length: 5 }, () => new Color());

export type DrawnSky = Readonly<{ setTime: (time: TimeOfDay) => void; show: (isShown: boolean) => void; blow: (seconds: number) => void; seeFrom: (height: number) => void }>;

const CLEARER_EVERY = 120;
export const hazeSeenFrom = (density: number, height: number): number => density / (1 + Math.max(0, height) / CLEARER_EVERY);

export function createDrawnSky(scene: Scene, { sunDirection, clouds, visitSeed }: Readonly<{ sunDirection: Vector3; clouds: Texture; visitSeed: number }>): DrawnSky {
  const uniforms = { uPanorama: { value: clouds }, uTurn: { value: 0 }, uDrift: { value: 0 }, uTop: { value: new Color() }, uLow: { value: new Color() }, uCloud: { value: new Color() }, uCloudShade: { value: new Color() }, uGlow: { value: new Color() }, uSunColor: { value: new Color() }, uGlowReach: { value: 0 }, uLowSun: { value: 0 }, uLit: { value: fiveColors() }, uShaded: { value: fiveColors() }, uSun: { value: sunDirection }, uBrightness: { value: 1 } };
  const dome = createSkyDome({ name: "DrawnSky", fragmentShader: SKY_FRAGMENT, uniforms });
  scene.add(dome);
  let nearGround = 0;
  return {
    show: (isShown) => { dome.visible = isShown; },
    seeFrom: (height) => { if (scene.fog instanceof FogExp2) scene.fog.density = hazeSeenFrom(nearGround, height); },
    blow: (seconds) => { uniforms.uDrift.value = driftOnArrival(visitSeed) + roamingDrift(seconds); },
    setTime: (time) => {
      const { top, low, cloud, cloudShade, glow, glowReach, sun, haze, hazeDensity, brightness, cloudsAcross, lowSunClouds } = WEATHER[time].drawn;
      uniforms.uLowSun.value = lowSunClouds === undefined ? 0 : 1;
      lowSunClouds?.lit.forEach((color, stop) => uniforms.uLit.value[stop]?.set(color));
      lowSunClouds?.shaded.forEach((color, stop) => uniforms.uShaded.value[stop]?.set(color));
      uniforms.uTop.value.set(top);
      uniforms.uLow.value.set(low);
      uniforms.uCloud.value.set(cloud);
      uniforms.uCloudShade.value.set(cloudShade);
      uniforms.uGlow.value.set(glow);
      uniforms.uGlowReach.value = glowReach;
      uniforms.uSunColor.value.set(sun);
      uniforms.uBrightness.value = brightness;
      uniforms.uTurn.value = sunTurn(cloudsAcross, sunDirection);
      nearGround = hazeDensity;
      scene.background = null;
      scene.fog = new FogExp2(new Color(haze).multiplyScalar(brightness), hazeDensity);
    },
  };
}
