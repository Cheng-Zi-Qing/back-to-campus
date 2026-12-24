import { FogExp2, ShaderChunk } from "three";
import { SUNSET_GRADIENT_GLSL } from "./sunsetPalette";

const HAZE_DENSITY = 0.00135;
const HAZE_FALLBACK_COLOR = 0xc97a5a;

type HazeColor = readonly [number, number, number];

const GRADIENT_HAZE_GLSL = /* glsl */ `
  ${SUNSET_GRADIENT_GLSL}
  vec3 sunsetHaze(vec3 direction) {
    return sunsetGradient(direction) * 0.82;
  }
`;

function horizonHazeGlsl(horizon: readonly HazeColor[]): string {
  const colors = horizon.map((color) => `vec3(${color.map((channel) => channel.toFixed(5)).join(", ")})`).join(", ");
  return /* glsl */ `
    const vec3 HORIZON[${horizon.length}] = vec3[${horizon.length}](${colors});
    vec3 sunsetHaze(vec3 direction) {
      float spot = (atan(direction.z, direction.x) / 6.2831853 + 0.5) * ${horizon.length}.0 - 0.5;
      int before = (int(floor(spot)) + ${horizon.length}) % ${horizon.length};
      return mix(HORIZON[before], HORIZON[(before + 1) % ${horizon.length}], fract(spot));
    }
  `;
}

export function installSunsetHaze(horizon?: readonly HazeColor[]): void {
  ShaderChunk.fog_pars_vertex = /* glsl */ `
    #ifdef USE_FOG
      varying vec3 vHazeOffset;
    #endif
  `;
  ShaderChunk.fog_vertex = /* glsl */ `
    #ifdef USE_FOG
      vHazeOffset = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;
    #endif
  `;
  ShaderChunk.fog_pars_fragment = /* glsl */ `
    #ifdef USE_FOG
      uniform vec3 fogColor;
      uniform float fogDensity;
      varying vec3 vHazeOffset;
      ${horizon === undefined ? GRADIENT_HAZE_GLSL : horizonHazeGlsl(horizon)}
    #endif
  `;
  ShaderChunk.fog_fragment = /* glsl */ `
    #ifdef USE_FOG
      float hazeDistance = max(length(vHazeOffset), 0.001);
      float hazeDepth = fogDensity * hazeDistance;
      float hazeAmount = 1.0 - exp(-hazeDepth * hazeDepth);
      vec3 hazeDirection = vHazeOffset / hazeDistance;
      hazeDirection = normalize(vec3(hazeDirection.x, max(hazeDirection.y, 0.015), hazeDirection.z));
      vec3 hazeColor = fogDensity < 0.0 ? sunsetHaze(hazeDirection) : fogColor;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColor, hazeAmount);
    #endif
  `;
}

export const createHaze = (): FogExp2 => createSunsetHaze(HAZE_DENSITY);
export const createSunsetHaze = (density: number): FogExp2 => new FogExp2(HAZE_FALLBACK_COLOR, -density);
