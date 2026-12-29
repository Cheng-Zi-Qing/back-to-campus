import { ShaderLib, UniformsLib, Vector3 } from "three";
import type { DirectionalLight, IUniform } from "three";

export type Limb = Readonly<{ from: Vector3; to: Vector3; radius: number }>;

export const MOST_LIMBS = 25;
const HEAD_ROWS = 2;
const ROW = 4;
const SUN_HALF_ANGLE = 0.0047;
const DARKENS = { from: 0.012, whole: 0.06 } as const;
const NAME = "figureLimbs";
const rows = new Float32Array((HEAD_ROWS + MOST_LIMBS * 2) * ROW);

export const FIGURE_SHADE_GLSL = /* glsl */ `
  uniform vec4 ${NAME}[ ${HEAD_ROWS + MOST_LIMBS * 2} ];
  float figureShade( vec3 sunPlace ) {
    vec4 reach = ${NAME}[ 0 ];
    if ( reach.w < 0.5 ) return 1.0;
    vec3 here = sunPlace * ${NAME}[ 1 ].xyz - reach.xyz;
    if ( dot( here.xy, here.xy ) > ${NAME}[ 1 ].w ) return 1.0;
    float light = 1.0;
    for ( int limb = 0; limb < ${MOST_LIMBS}; limb ++ ) {
      if ( float( limb ) >= reach.w ) break;
      vec4 from = ${NAME}[ ${HEAD_ROWS} + limb * 2 ];
      vec3 way = ${NAME}[ ${HEAD_ROWS + 1} + limb * 2 ].xyz - from.xyz;
      float along = clamp( dot( here.xy - from.xy, way.xy ) / max( dot( way.xy, way.xy ), 1e-6 ), 0.0, 1.0 );
      vec3 nearest = here - from.xyz - way * along;
      float aside = length( nearest.xy );
      float behind = nearest.z - sqrt( max( from.w * from.w - aside * aside, 0.0 ) );
      if ( behind <= ${DARKENS.from} ) continue;
      float blur = 0.004 + behind * ${SUN_HALF_ANGLE};
      float past = smoothstep( from.w - blur, from.w + blur, aside );
      light = min( light, mix( 1.0, past, smoothstep( ${DARKENS.from}, ${DARKENS.whole}, behind ) ) );
    }
    return light;
  }
`;

type Shaded = Record<string, IUniform>;

export function letFigureShade(): void {
  const lit = [UniformsLib.lights, ...Object.values(ShaderLib).map(({ uniforms }) => uniforms)] as unknown as readonly Shaded[];
  for (const uniforms of lit) if ("directionalShadowMatrix" in uniforms) uniforms[NAME] = { value: rows };
}

export function limbsInSun(limbs: readonly Limb[], sun: DirectionalLight): Float32Array {
  const { matrix, camera } = sun.shadow;
  const away = sun.target.position.clone().sub(sun.position).normalize();
  const [origin, deeper] = [new Vector3().applyMatrix4(matrix), away.applyMatrix4(matrix)];
  const scale = new Vector3(camera.right - camera.left, camera.top - camera.bottom, 1 / (deeper.z - origin.z));
  const placed = limbs.slice(0, MOST_LIMBS).map(({ from, to, radius }) => ({ from: from.clone().applyMatrix4(matrix).multiply(scale), to: to.clone().applyMatrix4(matrix).multiply(scale), radius }));
  const middle = placed.reduce((sum, { from, to }) => sum.add(from).add(to), new Vector3()).divideScalar(Math.max(1, placed.length * 2));
  const reach = placed.reduce((most, { from, to, radius }) => Math.max(most, ...[from, to].map((end) => Math.hypot(end.x - middle.x, end.y - middle.y) + radius)), 0) + 0.6;
  const filled = new Float32Array(rows.length);
  filled.set([middle.x, middle.y, middle.z, placed.length, scale.x, scale.y, scale.z, reach * reach]);
  placed.forEach(({ from, to, radius }, index) => filled.set([from.x - middle.x, from.y - middle.y, from.z - middle.z, radius, to.x - middle.x, to.y - middle.y, to.z - middle.z, 0], (HEAD_ROWS + index * 2) * ROW));
  return filled;
}

export function castFigure(limbs: readonly Limb[], sun: DirectionalLight): void {
  if (sun.shadow.needsUpdate || sun.shadow.autoUpdate) sun.shadow.updateMatrices(sun);
  rows.set(limbsInSun(limbs, sun));
}
