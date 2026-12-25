import type { MeshStandardMaterial } from "three";

export const WEATHERING_GLSL = /* glsl */ `
  float weatherHash(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }
  float weatherNoise(vec2 spot) {
    vec2 cell = floor(spot);
    vec2 part = smoothstep(0.0, 1.0, fract(spot));
    return mix(
      mix(weatherHash(cell), weatherHash(cell + vec2(1.0, 0.0)), part.x),
      mix(weatherHash(cell + vec2(0.0, 1.0)), weatherHash(cell + vec2(1.0, 1.0)), part.x),
      part.y);
  }
  vec3 weathered(vec3 stone, vec3 spot, vec3 facing) {
    float along = spot.x + spot.z;
    float ledge = smoothstep(0.35, 0.8, facing.y);
    float streaks = smoothstep(0.52, 0.9, weatherNoise(vec2(along * 2.3, spot.y * 0.16)) * 0.65 + weatherNoise(vec2(along * 7.0, spot.y * 0.4)) * 0.35);
    float soot = smoothstep(0.45, 0.85, weatherNoise(vec2(along * 0.16, spot.y * 0.3)));
    float dirt = max(ledge * 0.5, streaks * 0.2 + soot * 0.12);
    #ifdef DRAWN
      dirt *= 0.2;
    #endif
    return stone * mix(vec3(1.0), vec3(0.42, 0.41, 0.4), dirt);
  }
`;

const GRIME_GLSL = /* glsl */ `
  vec3 grimed(vec3 stone, vec3 spot, float amount) {
    float along = spot.x + spot.z;
    float patches = weatherNoise(vec2(along * 5.0, spot.y * 3.0)) * 0.6 + weatherNoise(vec2(along * 19.0, spot.y * 9.0)) * 0.4;
    #ifdef DRAWN
      amount *= 0.3;
    #endif
    return stone * mix(vec3(1.0), vec3(0.17, 0.18, 0.17), clamp(amount * (0.55 + 0.75 * patches), 0.0, 1.0));
  }
`;

export function weatherStone(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWeatherSpot;\nvarying vec3 vWeatherFacing;\nattribute float grime;\nvarying float vGrime;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWeatherSpot = (modelMatrix * vec4(position, 1.0)).xyz;\nvWeatherFacing = mat3(modelMatrix) * normal;\nvGrime = grime;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWeatherSpot;\nvarying vec3 vWeatherFacing;\nvarying float vGrime;\n${WEATHERING_GLSL}${GRIME_GLSL}`)
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = weathered(diffuseColor.rgb, vWeatherSpot, normalize(vWeatherFacing));\ndiffuseColor.rgb = grimed(diffuseColor.rgb, vWeatherSpot, vGrime);");
  };
  material.customProgramCacheKey = () => "weathered-stone-grime";
  return material;
}

const MOTTLE_GLSL = /* glsl */ `
  vec3 mottled(vec3 brick, vec3 spot, vec3 facing) {
    vec2 across = vec2(spot.x + spot.z, spot.y);
    float patches = weatherNoise(across * 0.31) * 0.55 + weatherNoise(across * 0.83 + 17.0) * 0.3 + weatherNoise(across * 2.9 + 5.0) * 0.15;
    float streaks = smoothstep(0.55, 0.92, weatherNoise(vec2(across.x * 1.7, across.y * 0.12)));
    float strength = 1.0;
    #ifdef DRAWN
      strength = 0.3;
    #endif
    return brick * mix(vec3(1.0), mix(vec3(0.8, 0.78, 0.78), vec3(1.1, 1.08, 1.05), patches) * mix(1.0, 0.86, streaks), strength);
  }
`;

export function mottleBrick(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWeatherSpot;\nvarying vec3 vWeatherFacing;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWeatherSpot = (modelMatrix * vec4(position, 1.0)).xyz;\nvWeatherFacing = mat3(modelMatrix) * normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWeatherSpot;\nvarying vec3 vWeatherFacing;\n${WEATHERING_GLSL}${MOTTLE_GLSL}`)
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = mottled(diffuseColor.rgb, vWeatherSpot, normalize(vWeatherFacing));");
  };
  material.customProgramCacheKey = () => "mottled-brick";
  return material;
}
