import type { WebGLProgramParametersWithUniforms } from "three";

type LeafShare = Readonly<{ through: number; scattered: number }>;

const EDGE_ON = { gone: 0.08, whole: 0.32 } as const;
const THROUGH_TINT = [1.12, 1.05, 0.7] as const;
const BACKLIT = 0.35;
const SKY_FROM_BOTH_SIDES = 2.2;
const DULL_SHEEN = 0.022;
const glsl = (value: number): string => value.toFixed(4);

const lightThroughLeaves = (through: number): string => /* glsl */ `
  #include <lights_physical_pars_fragment>
  void RE_Direct_Leaf(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
    float facing = dot(geometryNormal, directLight.direction);
    vec3 passed = material.diffuseColor * vec3(${THROUGH_TINT.map(glsl).join(", ")}) * ${glsl(through)};
    reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * (saturate(facing) * (material.diffuseColor + vec3(${glsl(DULL_SHEEN)})) + saturate(0.35 - facing) * passed);
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Leaf
`;

const SKY_ON_LEAVES_GLSL = /* glsl */ `
  #include <lights_fragment_end>
  reflectedLight.indirectDiffuse *= ${glsl(SKY_FROM_BOTH_SIDES)};
  reflectedLight.directSpecular = vec3(0.0);
  reflectedLight.indirectSpecular = irradiance * RECIPROCAL_PI * ${glsl(DULL_SHEEN)};
`;

const EDGE_ON_GLSL = /* glsl */ `
  float sheetFacing = abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition)));
  diffuseColor.a *= smoothstep(${glsl(EDGE_ON.gone)}, ${glsl(EDGE_ON.whole)}, sheetFacing);
  #include <alphatest_fragment>
`;

const scatteredInTheCrown = (scattered: number): string => /* glsl */ `
  float backlit = pow(max(dot(normalize(-vViewPosition), normalize((viewMatrix * vec4(uSunDirection, 0.0)).xyz)), 0.0), 5.0);
  totalEmissiveRadiance += diffuseColor.rgb * uSunColor * (${glsl(scattered)} + ${glsl(BACKLIT)} * backlit);
  #include <emissivemap_fragment>
`;

export function shadeAsRealLeaves(shader: WebGLProgramParametersWithUniforms, { through, scattered }: LeafShare): void {
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <lights_physical_pars_fragment>", lightThroughLeaves(through))
    .replace("#include <lights_fragment_end>", SKY_ON_LEAVES_GLSL)
    .replace("#include <alphatest_fragment>", EDGE_ON_GLSL)
    .replace("#include <emissivemap_fragment>", scatteredInTheCrown(scattered));
}
