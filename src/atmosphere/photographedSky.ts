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
  vec3 smoothClouds(vec3 ray) {
    vec3 across = normalize(vec3(-ray.z, 0.0, ray.x)) * 0.0045;
    vec3 up = vec3(0.0, 0.0045, 0.0);
    vec3 blurred = 0.25 * (cloudsPassing(normalize(ray + across + up)) + cloudsPassing(normalize(ray + across - up)) + cloudsPassing(normalize(ray - across + up)) + cloudsPassing(normalize(ray - across - up)));
    return mix(cloudsPassing(ray), blurred, 0.85 * awayFromSun(ray));
  }

  void main() {
    vec3 ray = normalize(vRay);
    float rise = max(ray.y, 0.0);
    vec3 photo = smoothClouds(ray);
    float brightness = dot(photo, vec3(0.2126, 0.7152, 0.0722));
    float glare = smoothstep(1.25, 0.15, acos(clamp(dot(ray, normalize(uSun)), -1.0, 1.0)));
    float hazy = 0.25 + 0.8 * exp(-rise * 3.6);
    float cloud = smoothstep(mix(hazy, 1.15, glare), mix(hazy + 0.42, 2.3, glare), photo.r / max(photo.b, 0.001)) * mix(1.0, 0.6, glare) * smoothstep(0.03, 0.13, rise);

    vec3 air = mix(vec3(0.06, 0.20, 0.56), vec3(0.012, 0.075, 0.33), smoothstep(0.08, 0.65, rise));
    air = mix(vec3(0.20, 0.23, 0.46), air, smoothstep(0.0, 0.24, rise)) * 1.15;
    float near = glowOf(ray, 3.6, 4.0);
    vec3 afterglow = mix(vec3(0.46, 0.27, 0.36), vec3(0.70, 0.17, 0.09), smoothstep(0.45, 0.95, sunwardOf(ray)) * exp(-rise * 2.2));
    vec3 lit = mix(afterglow, vec3(1.35, 0.42, 0.10), near);
    vec3 shaded = mix(air * 0.62 + vec3(0.03, 0.015, 0.0), vec3(0.025, 0.035, 0.12), glare);
    vec3 body = mix(shaded, lit, smoothstep(0.36, 0.86, brightness) * 0.85);
    vec3 color = mix(air, body, cloud * 0.92);
    float band = glowOf(ray, 11.0, 5.0);
    color = mix(color, vec3(1.3, 0.42, 0.10), band * 0.85);
    color += vec3(4.0, 1.5, 0.35) * smoothstep(0.99982, 0.99990, dot(ray, normalize(uSun)));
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
