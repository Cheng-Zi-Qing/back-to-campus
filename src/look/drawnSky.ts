import { BackSide, Color, FogExp2, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import type { Scene } from "three";
import type { TimeOfDay } from "../atmosphere/atmosphere";
import { NOISE_GLSL } from "../world/groundRelief";

type Palette = Readonly<{ top: number; low: number; cloud: number; cloudShade: number; haze: number; hazeDensity: number; brightness: number }>;

const PALETTES: Readonly<Record<TimeOfDay, Palette>> = {
  day: { top: 0x62a9d8, low: 0xc9ebf0, cloud: 0xffffff, cloudShade: 0xb4d3e6, haze: 0xb4dbe6, hazeDensity: 0.0021, brightness: 1.5 },
  sunset: { top: 0x5f86bd, low: 0xffcf8c, cloud: 0xffe0b4, cloudShade: 0xc793a8, haze: 0xf0c39c, hazeDensity: 0.002, brightness: 0.95 },
};
const DRIFT_PER_SECOND = 0.004;

const SKY_VERTEX = /* glsl */ `
  varying vec3 vToward;
  void main() {
    vToward = position;
    gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww;
  }
`;
const SKY_FRAGMENT = /* glsl */ `
  varying vec3 vToward;
  uniform vec3 uTop, uLow, uCloud, uCloudShade, uSun;
  uniform float uBrightness, uDrift;
  ${NOISE_GLSL}
  float puffs(vec2 at) {
    float shape = spotNoise(at * 0.9) * 0.52 + spotNoise(at * 2.1 + 7.0) * 0.27 + spotNoise(at * 5.0 + 3.0) * 0.14 + spotNoise(at * 11.0) * 0.07;
    return shape;
  }
  void main() {
    vec3 toward = normalize(vToward);
    float rise = max(toward.y, 0.0);
    vec3 sky = mix(uLow, uTop, smoothstep(0.0, 0.42, rise));
    vec2 at = toward.xz / (rise + 0.24) * 2.3 + vec2(uDrift, uDrift * 0.4);
    float here = puffs(at);
    float edge = 0.56;
    float cover = smoothstep(edge, edge + 0.075, here) * smoothstep(0.03, 0.12, rise);
    float below = puffs(at + normalize(uSun.xz) * 0.16);
    float lit = smoothstep(-0.05, 0.02, here - below) * 0.45 + 0.55 * (1.0 - smoothstep(0.66, 0.76, here));
    vec3 cloud = mix(uCloudShade, uCloud, lit);
    gl_FragColor = vec4(mix(sky, cloud, cover * 0.94) * uBrightness, 1.0);
  }
`;

export type DrawnSky = Readonly<{ setTime: (time: TimeOfDay) => void; drift: (elapsedSeconds: number) => void }>;

export function createDrawnSky(scene: Scene, sunDirection: Vector3): DrawnSky {
  const uniforms = { uTop: { value: new Color() }, uLow: { value: new Color() }, uCloud: { value: new Color() }, uCloudShade: { value: new Color() }, uSun: { value: sunDirection }, uBrightness: { value: 1 }, uDrift: { value: 0 } };
  const dome = new Mesh(new SphereGeometry(1, 32, 16), new ShaderMaterial({ name: "DrawnSky", uniforms, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: BackSide, depthWrite: false }));
  dome.frustumCulled = false;
  scene.add(dome);
  return {
    setTime: (time) => {
      const { top, low, cloud, cloudShade, haze, hazeDensity, brightness } = PALETTES[time];
      uniforms.uTop.value.set(top);
      uniforms.uLow.value.set(low);
      uniforms.uCloud.value.set(cloud);
      uniforms.uCloudShade.value.set(cloudShade);
      uniforms.uBrightness.value = brightness;
      scene.background = null;
      scene.fog = new FogExp2(new Color(haze).multiplyScalar(brightness), hazeDensity);
    },
    drift: (elapsedSeconds) => { uniforms.uDrift.value = elapsedSeconds * DRIFT_PER_SECOND; },
  };
}
