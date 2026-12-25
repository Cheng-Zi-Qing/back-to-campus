import { PMREMGenerator, Scene, Vector3 } from "three";
import type { Mesh, Texture, WebGLRenderer } from "three";
import type { Direction } from "../sunset/sunDirection";
import { createSkyDome, SKY_RADIUS } from "./skyDome";
import { sunTurn } from "./skyPanorama";
import type { TimeOfDay } from "./weather";

const PASSING_GLSL = /* glsl */ `
  uniform float uBefore, uBeforeShare;

  vec3 cloudsPassing(vec3 ray) {
    float freedom = awayFromSun(ray);
    return mix(panoramaAlong(ray, freedom).rgb, panoramaDrifted(ray, uBefore * freedom).rgb, uBeforeShare);
  }
`;

const SUNNY_FRAGMENT = /* glsl */ `
  void main() {
    vec3 ray = normalize(vRay);
    vec3 photo = cloudsPassing(ray);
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
  const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

  vec3 cloudsAround(vec3 ray, float reach) {
    vec3 across = normalize(vec3(-ray.z, 0.0, ray.x)) * reach;
    vec3 up = vec3(0.0, reach * 0.6, 0.0);
    return 0.25 * (cloudsPassing(normalize(ray + across + up)) + cloudsPassing(normalize(ray + across - up)) + cloudsPassing(normalize(ray - across + up)) + cloudsPassing(normalize(ray - across - up)));
  }

  void main() {
    vec3 ray = normalize(vRay);
    float rise = max(ray.y, 0.0);
    float sunward = sunwardOf(ray);
    float glare = smoothstep(1.25, 0.15, acos(clamp(dot(ray, normalize(uSun)), -1.0, 1.0)));
    vec3 photo = mix(cloudsPassing(ray), cloudsAround(ray, 0.0045), 0.85 * awayFromSun(ray));
    float light = dot(photo, LUMA);
    float around = dot(cloudsAround(ray, 0.09), LUMA);
    float detail = (light - around) / max(around, 0.02);
    float whiteness = photo.r / max(photo.b, 0.001);
    float hazy = 0.25 + 0.8 * exp(-rise * 3.6);
    float cover = smoothstep(hazy, hazy + 0.42, whiteness) * smoothstep(0.02, 0.12, rise);
    float ridge = smoothstep(-0.12, 0.30, detail);
    float cloud = cover * mix(1.0, 0.4 + 0.6 * ridge, glare);

    vec3 air = mix(vec3(0.075, 0.17, 0.56), vec3(0.022, 0.115, 0.52), smoothstep(0.08, 0.6, rise));
    air = mix(mix(vec3(0.20, 0.23, 0.46), vec3(0.07, 0.065, 0.40), smoothstep(0.5, 0.95, sunward)), air, smoothstep(0.0, 0.2, rise)) * 1.2;
    air = mix(air, vec3(0.66, 0.07, 0.03), glowOf(ray, 9.0, 6.0) * 0.8);

    vec3 rose = mix(vec3(0.27, 0.15, 0.31), vec3(0.64, 0.075, 0.09), smoothstep(0.35, 0.9, sunward));
    vec3 ember = mix(vec3(0.62, 0.24, 0.26), vec3(0.95, 0.13, 0.015), smoothstep(0.5, 0.95, sunward));
    vec3 lit = mix(ember, rose, smoothstep(0.08, 0.45, rise));
    vec3 shaded = mix(vec3(0.10, 0.11, 0.30), vec3(0.055, 0.035, 0.18), glare);
    float burning = mix(smoothstep(0.36, 0.86, light), ridge, glare);
    vec3 color = mix(air, mix(shaded, lit, burning), cloud * 0.92);

    float band = glowOf(ray, 11.0, 5.0);
    color = mix(color, vec3(1.15, 0.31, 0.03), band * 0.9);
    color = max(mix(vec3(dot(color, LUMA)), color, 1.0 + 0.32 * sunward * (1.0 - smoothstep(0.25, 0.6, rise))), 0.0);
    color += vec3(3.0, 0.85, 0.15) * smoothstep(0.99982, 0.99990, dot(ray, normalize(uSun)));
    color = mix(color, vec3(0.07, 0.085, 0.15), smoothstep(0.0, -0.1, ray.y));
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor = vec4(color * (1.0 + grain * 0.02), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const FRAGMENTS: Readonly<Record<TimeOfDay, string>> = { day: SUNNY_FRAGMENT, sunset: DUSK_FRAGMENT };
type SkyView = Readonly<{ picture: Texture; sun: Direction; sunAcross: number; clouds: Readonly<Record<"uDrift" | "uBefore" | "uBeforeShare", { value: number }>> }>;

export function createPhotographedDome(time: TimeOfDay, { picture, sun, sunAcross, clouds }: SkyView): Mesh {
  const uniforms = { uPanorama: { value: picture }, uTurn: { value: sunTurn(sunAcross, sun) }, ...clouds, uSun: { value: new Vector3(sun.x, sun.y, sun.z) } };
  return createSkyDome({ name: "PhotographedSky", fragmentShader: `${PASSING_GLSL}\n${FRAGMENTS[time]}`, uniforms });
}

export function bakeLighting(renderer: WebGLRenderer, dome: Mesh): Texture {
  const scene = new Scene();
  scene.add(dome);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0, 0.1, SKY_RADIUS * 2);
  generator.dispose();
  return texture;
}
