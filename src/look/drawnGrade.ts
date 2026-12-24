import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const GRADE_GLSL = /* glsl */ `
  uniform sampler2D tDiffuse;
  varying vec2 vUv;
  void main() {
    vec3 seen = texture2D(tDiffuse, vUv).rgb;
    float light = dot(seen, vec3(0.299, 0.587, 0.114));
    vec3 vivid = mix(vec3(light), seen, 1.05);
    vec3 shadowed = vivid * vec3(0.9, 1.0, 1.02) + vec3(0.07, 0.1, 0.12);
    vec3 sunny = vivid * vec3(1.04, 1.05, 1.0) + vec3(0.03, 0.035, 0.03);
    gl_FragColor = vec4(mix(shadowed, sunny, smoothstep(0.12, 0.6, light)), 1.0);
  }
`;

export const createDrawnGrade = (): ShaderPass => new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: GRADE_GLSL,
});
