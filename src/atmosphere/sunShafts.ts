import { Color, Vector2, Vector3 } from "three";
import type { PerspectiveCamera } from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const SHAFT_SHADER = {
  name: "SunShafts",
  uniforms: {
    tDiffuse: { value: null },
    uSunSpot: { value: new Vector2(0.5, 0.5) },
    uTint: { value: new Color(0.95, 0.68, 0.72) },
    uStrength: { value: 0 },
    uAspect: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uSunSpot;
    uniform vec3 uTint;
    uniform float uStrength;
    uniform float uAspect;
    varying vec2 vUv;
    const int STEPS = 48;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 stride = (uSunSpot - vUv) / float(STEPS) * 0.92;
      float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      vec2 spot = vUv + stride * jitter;
      float light = 0.0;
      float weight = 1.0;
      float total = 0.0;
      for (int index = 0; index < STEPS; index++) {
        vec3 seen = texture2D(tDiffuse, clamp(spot, 0.001, 0.999)).rgb;
        vec2 fromSun = (spot - uSunSpot) * vec2(uAspect, 1.0);
        float nearSun = exp(-dot(fromSun, fromSun) * 14.0);
        light += clamp(dot(seen, vec3(0.3, 0.5, 0.2)) - 0.5, 0.0, 1.2) * nearSun * weight;
        total += weight;
        weight *= 0.985;
        spot += stride;
      }
      gl_FragColor = vec4(base.rgb + uTint * (light / total) * uStrength, base.a);
    }
  `,
};

export type SunShafts = Readonly<{ pass: ShaderPass; aim: (camera: PerspectiveCamera, sunDirection: Vector3, strength: number) => void }>;

export function createSunShafts(): SunShafts {
  const pass = new ShaderPass(SHAFT_SHADER);
  const projected = new Vector3();
  const facing = new Vector3();
  return {
    pass,
    aim: (camera, sunDirection, strength) => {
      camera.getWorldDirection(facing);
      const toward = Math.max(0, facing.dot(sunDirection));
      projected.copy(sunDirection).multiplyScalar(1000).add(camera.position).project(camera);
      const uniforms = pass.uniforms as typeof SHAFT_SHADER.uniforms;
      uniforms.uSunSpot.value.set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5);
      uniforms.uAspect.value = camera.aspect;
      const seen = strength * Math.min(1, Math.max(0, (toward - 0.35) * 2.5));
      uniforms.uStrength.value = seen;
      pass.enabled = seen > 0;
    },
  };
}
