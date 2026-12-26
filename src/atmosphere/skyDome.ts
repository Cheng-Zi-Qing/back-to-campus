import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { panoramaGlsl } from "./skyPanorama";

export const SKY_RADIUS = 3500;

const DOME_VERTEX = /* glsl */ `
  varying vec3 vRay;
  void main() {
    vRay = position;
    vec4 turned = viewMatrix * vec4(position, 0.0);
    gl_Position = projectionMatrix * vec4(turned.xyz, 1.0);
    #ifdef USE_REVERSED_DEPTH_BUFFER
      gl_Position.z = gl_Position.w * 0.000001;
    #else
      gl_Position.z = gl_Position.w * 0.999999;
    #endif
  }
`;

const DOME_GLSL = /* glsl */ `
  uniform vec3 uSun;
  varying vec3 vRay;
  ${panoramaGlsl}

  float sunwardOf(vec3 ray) {
    return dot(normalize(ray.xz + vec2(0.0001)), normalize(uSun.xz)) * 0.5 + 0.5;
  }

  float awayFromSun(vec3 ray) {
    return smoothstep(0.05, 0.75, acos(clamp(dot(ray, normalize(uSun)), -1.0, 1.0)));
  }

  float glowOf(vec3 ray, float thinness, float focus) {
    return exp(-max(ray.y, 0.0) * thinness) * pow(sunwardOf(ray), focus);
  }
`;

type DomeSpec = Readonly<{ name: string; fragmentShader: string; uniforms: Record<string, { value: unknown }> }>;

export function createSkyDome({ name, fragmentShader, uniforms }: DomeSpec): Mesh {
  const material = new ShaderMaterial({ name, uniforms, vertexShader: DOME_VERTEX, fragmentShader: `${DOME_GLSL}\n${fragmentShader}`, side: BackSide, depthWrite: false });
  const dome = new Mesh(new SphereGeometry(SKY_RADIUS, 96, 48), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}
