import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import type { Texture, WebGLRenderer } from "three";
import type { Direction } from "../sunset/sunDirection";
import { panoramaGlsl, sunTurn } from "./skyPanorama";

export const SKY_PICTURES = { day: "/sky/sunny_cumulus.jpg", sunset: "/sky/evening_altocumulus.jpg" } as const;
const SUNNY_SUN_ACROSS = 0.594;
const DUSK_SUN_ACROSS = 0.2;
const SKY_RADIUS = 3500;

const DOME_VERTEX = /* glsl */ `
  varying vec3 vRay;
  void main() {
    vRay = position;
    vec4 turned = viewMatrix * vec4(position, 0.0);
    gl_Position = projectionMatrix * vec4(turned.xyz, 1.0);
    gl_Position.z = gl_Position.w * 0.999999;
  }
`;

const SUNNY_FRAGMENT = /* glsl */ `
  uniform vec3 uSun;
  varying vec3 vRay;
  ${panoramaGlsl}

  void main() {
    vec3 ray = normalize(vRay);
    vec3 photo = panoramaAlong(ray).rgb;
    float brightness = dot(photo, vec3(0.2126, 0.7152, 0.0722));
    vec3 color = mix(vec3(brightness), photo, 0.86) * vec3(0.9, 1.1, 1.0) * 2.0;
    color = mix(color, vec3(0.62, 0.86, 1.15), exp(-max(ray.y, 0.0) * 14.0) * 0.55);
    color += vec3(2.2, 2.0, 1.7) * smoothstep(0.9988, 0.9996, dot(ray, normalize(uSun)));
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor = vec4(color * (1.0 + grain * 0.02), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const DUSK_FRAGMENT = /* glsl */ `
  uniform vec3 uSun;
  varying vec3 vRay;
  ${panoramaGlsl}

  void main() {
    vec3 ray = normalize(vRay);
    float rise = max(ray.y, 0.0);
    vec3 photo = panoramaAlong(ray).rgb;
    float brightness = dot(photo, vec3(0.2126, 0.7152, 0.0722));
    float cloud = smoothstep(0.32, 0.8, photo.r / max(photo.b, 0.001));
    float sunward = dot(normalize(ray.xz + vec2(0.0001)), normalize(uSun.xz)) * 0.5 + 0.5;

    vec3 air = mix(vec3(0.085, 0.29, 0.78), vec3(0.016, 0.105, 0.46), smoothstep(0.08, 0.65, rise));
    air = mix(vec3(0.24, 0.28, 0.58), air, smoothstep(0.0, 0.2, rise)) * clamp(brightness / 0.2, 0.75, 1.25);
    float near = exp(-rise * 3.6) * pow(sunward, 4.0);
    vec3 afterglow = mix(vec3(0.20, 0.21, 0.46), vec3(0.80, 0.19, 0.27), smoothstep(0.3, 0.92, sunward));
    vec3 lit = mix(afterglow, vec3(1.35, 0.42, 0.10), near);
    vec3 body = mix(vec3(0.07, 0.085, 0.26), lit, smoothstep(0.16, 0.62, brightness));
    vec3 color = mix(air, mix(body, photo * vec3(0.95, 0.72, 0.9), 0.14), cloud);
    float band = exp(-rise * 11.0) * pow(sunward, 5.0);
    color = mix(color, vec3(1.3, 0.42, 0.10), band * 0.85);
    color += vec3(4.0, 2.4, 1.2) * smoothstep(0.99985, 0.99995, dot(ray, normalize(uSun)));
    color = mix(color, vec3(0.07, 0.085, 0.15), smoothstep(0.0, -0.1, ray.y));
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor = vec4(color * (1.0 + grain * 0.02), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

type SkyView = Readonly<{ picture: Texture; sun: Direction }>;
export type PhotographedDusk = Readonly<{ dome: Mesh; lighting: Texture }>;

export const createSunnyDome = (view: SkyView): Mesh => createDome(SUNNY_FRAGMENT, view, SUNNY_SUN_ACROSS);

export function createPhotographedDusk(renderer: WebGLRenderer, view: SkyView): PhotographedDusk {
  const build = (): Mesh => createDome(DUSK_FRAGMENT, view, DUSK_SUN_ACROSS);
  return { dome: build(), lighting: bakeLighting(renderer, build()) };
}

function createDome(fragmentShader: string, { picture, sun }: SkyView, sunAcross: number): Mesh {
  const uniforms = { uPanorama: { value: picture }, uTurn: { value: sunTurn(sunAcross, sun) }, uSun: { value: new Vector3(sun.x, sun.y, sun.z) } };
  const material = new ShaderMaterial({ name: "PhotographedSky", uniforms, vertexShader: DOME_VERTEX, fragmentShader, side: BackSide, depthWrite: false });
  const dome = new Mesh(new SphereGeometry(SKY_RADIUS, 96, 48), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}

function bakeLighting(renderer: WebGLRenderer, dome: Mesh): Texture {
  const scene = new Scene();
  scene.add(dome);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0, 0.1, SKY_RADIUS * 2);
  generator.dispose();
  return texture;
}
