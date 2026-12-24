import { Color, FogExp2 } from "three";
import type { Scene, Texture, Vector3 } from "three";
import { roamingDrift } from "../atmosphere/cloudDrift";
import { createSkyDome } from "../atmosphere/skyDome";
import { sunTurn } from "../atmosphere/skyPanorama";
import { WEATHER } from "../atmosphere/weather";
import type { TimeOfDay } from "../atmosphere/weather";

export const PAINTED_CLOUDS_URL = "/sky/painted_cumulus.jpg";

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTop, uLow, uCloud, uCloudShade, uGlow, uSunColor;
  uniform float uBrightness, uGlowReach;

  vec3 cloudTone(float light, vec3 bright) {
    vec3 body = mix(uCloudShade, bright, smoothstep(0.1, 0.5, light));
    return mix(body, uSunColor, smoothstep(0.5, 0.9, light) * 0.7);
  }

  void main() {
    vec3 toward = normalize(vRay);
    float rise = max(toward.y, 0.0);
    vec3 sky = mix(uLow, uTop, smoothstep(0.0, 0.42, rise));
    float band = glowOf(toward, 9.0, 4.0) * uGlowReach;
    sky = mix(sky, uGlow, band);
    float nearSun = dot(toward, normalize(uSun));
    sky = mix(sky, uSunColor, pow(max(nearSun, 0.0), 60.0) * 0.3);
    sky = mix(sky, uSunColor * 1.6, smoothstep(0.9990, 0.9993, nearSun));
    vec4 clouds = panoramaAlong(toward, 1.0);
    float cover = smoothstep(0.2, 0.75, clouds.g) * smoothstep(0.0, 0.09, toward.y);
    sky = mix(sky, cloudTone(clouds.r, mix(uCloud, uGlow, band)), cover);
    gl_FragColor = vec4(sky * uBrightness, 1.0);
  }
`;

export type DrawnSky = Readonly<{ setTime: (time: TimeOfDay) => void; blow: (seconds: number) => void }>;

export function createDrawnSky(scene: Scene, { sunDirection, clouds }: Readonly<{ sunDirection: Vector3; clouds: Texture }>): DrawnSky {
  const uniforms = { uPanorama: { value: clouds }, uTurn: { value: 0 }, uDrift: { value: 0 }, uTop: { value: new Color() }, uLow: { value: new Color() }, uCloud: { value: new Color() }, uCloudShade: { value: new Color() }, uGlow: { value: new Color() }, uSunColor: { value: new Color() }, uGlowReach: { value: 0 }, uSun: { value: sunDirection }, uBrightness: { value: 1 } };
  scene.add(createSkyDome({ name: "DrawnSky", fragmentShader: SKY_FRAGMENT, uniforms }));
  return {
    blow: (seconds) => { uniforms.uDrift.value = roamingDrift(seconds); },
    setTime: (time) => {
      const { top, low, cloud, cloudShade, glow, glowReach, sun, haze, hazeDensity, brightness } = WEATHER[time].drawn;
      uniforms.uTop.value.set(top);
      uniforms.uLow.value.set(low);
      uniforms.uCloud.value.set(cloud);
      uniforms.uCloudShade.value.set(cloudShade);
      uniforms.uGlow.value.set(glow);
      uniforms.uGlowReach.value = glowReach;
      uniforms.uSunColor.value.set(sun);
      uniforms.uBrightness.value = brightness;
      uniforms.uTurn.value = sunTurn(WEATHER[time].sky.sunAcross, sunDirection);
      scene.background = null;
      scene.fog = new FogExp2(new Color(haze).multiplyScalar(brightness), hazeDensity);
    },
  };
}
