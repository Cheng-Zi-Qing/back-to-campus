import { BackSide, Color, FogExp2, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import type { Scene, Texture } from "three";
import type { TimeOfDay } from "../atmosphere/atmosphere";
import { panoramaGlsl, sunTurn } from "../atmosphere/skyPanorama";

export const PAINTED_CLOUDS = { url: "/sky/painted_cumulus.jpg", sunAcross: { day: 0.594, sunset: 0.2 } } as const;

type Palette = Readonly<{ top: number; low: number; cloud: number; cloudShade: number; glow: number; glowReach: number; sun: number; haze: number; hazeDensity: number; brightness: number }>;

const PALETTES: Readonly<Record<TimeOfDay, Palette>> = {
  day: { top: 0x62a9d8, low: 0xc9ebf0, cloud: 0xffffff, cloudShade: 0x9cc3e0, glow: 0xfff6dc, glowReach: 0.25, sun: 0xfffbe8, haze: 0xb4dbe6, hazeDensity: 0.0021, brightness: 1.5 },
  sunset: { top: 0x2a62c0, low: 0x8fa4dc, cloud: 0xec8fa6, cloudShade: 0x7a74c0, glow: 0xff9a5c, glowReach: 1, sun: 0xffe2b8, haze: 0x7f8fc8, hazeDensity: 0.0013, brightness: 0.95 },
};

const SKY_VERTEX = /* glsl */ `
  varying vec3 vToward;
  void main() {
    vToward = position;
    gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww;
  }
`;
const SKY_FRAGMENT = /* glsl */ `
  varying vec3 vToward;
  uniform vec3 uTop, uLow, uCloud, uCloudShade, uSun, uGlow, uSunColor;
  uniform float uBrightness, uGlowReach;
  ${panoramaGlsl}

  vec3 cloudTone(float light, vec3 bright) {
    vec3 body = mix(uCloudShade, bright, smoothstep(0.1, 0.5, light));
    return mix(body, uSunColor, smoothstep(0.5, 0.9, light) * 0.7);
  }

  void main() {
    vec3 toward = normalize(vToward);
    float rise = max(toward.y, 0.0);
    vec3 sky = mix(uLow, uTop, smoothstep(0.0, 0.42, rise));
    float sunward = dot(normalize(toward.xz + vec2(0.0001)), normalize(uSun.xz)) * 0.5 + 0.5;
    float band = exp(-rise * 9.0) * pow(sunward, 4.0) * uGlowReach;
    sky = mix(sky, uGlow, band);
    float nearSun = dot(toward, normalize(uSun));
    sky = mix(sky, uSunColor, pow(max(nearSun, 0.0), 60.0) * 0.3);
    sky = mix(sky, uSunColor * 1.6, smoothstep(0.9990, 0.9993, nearSun));
    vec4 clouds = panoramaAlong(toward);
    float cover = smoothstep(0.2, 0.75, clouds.g) * smoothstep(0.0, 0.09, toward.y);
    sky = mix(sky, cloudTone(clouds.r, mix(uCloud, uGlow, band)), cover);
    gl_FragColor = vec4(sky * uBrightness, 1.0);
  }
`;

export type DrawnSky = Readonly<{ setTime: (time: TimeOfDay) => void }>;

export function createDrawnSky(scene: Scene, { sunDirection, clouds }: Readonly<{ sunDirection: Vector3; clouds: Texture }>): DrawnSky {
  const uniforms = { uPanorama: { value: clouds }, uTurn: { value: 0 }, uTop: { value: new Color() }, uLow: { value: new Color() }, uCloud: { value: new Color() }, uCloudShade: { value: new Color() }, uGlow: { value: new Color() }, uSunColor: { value: new Color() }, uGlowReach: { value: 0 }, uSun: { value: sunDirection }, uBrightness: { value: 1 } };
  const dome = new Mesh(new SphereGeometry(1, 32, 16), new ShaderMaterial({ name: "DrawnSky", uniforms, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: BackSide, depthWrite: false }));
  dome.frustumCulled = false;
  scene.add(dome);
  return {
    setTime: (time) => {
      const { top, low, cloud, cloudShade, glow, glowReach, sun, haze, hazeDensity, brightness } = PALETTES[time];
      uniforms.uTop.value.set(top);
      uniforms.uLow.value.set(low);
      uniforms.uCloud.value.set(cloud);
      uniforms.uCloudShade.value.set(cloudShade);
      uniforms.uGlow.value.set(glow);
      uniforms.uGlowReach.value = glowReach;
      uniforms.uSunColor.value.set(sun);
      uniforms.uBrightness.value = brightness;
      uniforms.uTurn.value = sunTurn(PAINTED_CLOUDS.sunAcross[time], sunDirection);
      scene.background = null;
      scene.fog = new FogExp2(new Color(haze).multiplyScalar(brightness), hazeDensity);
    },
  };
}
