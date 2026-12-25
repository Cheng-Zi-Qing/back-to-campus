import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, InstancedBufferAttribute, DoubleSide, InstancedMesh, MeshLambertMaterial, Object3D, OctahedronGeometry } from "three";
import { randomBetween } from "../random";
import type { Random } from "../random";
import type { Shirt } from "./shirts";

const TAKEN = 0.93;
const BENCH_ABOVE_FLOOR = 0.42;
const BEFORE_BENCH = 0.18;
const HEIGHTS = [0.88, 1.08] as const;
const SHADES = [0.75, 1.15] as const;
const SKINS = [0xf0c9a4, 0xd9a679, 0xa8734a, 0x6d4630] as const;
const PART = { shirt: 0, skin: 1, hat: 2, legs: 3 } as const;
const WAIST = 0.72;
const CLAPPING = 0.55;
const HEADER = /* glsl */ `attribute float part; attribute float reach; attribute vec3 skinTone; attribute vec3 mood; uniform float uSeconds; varying float vMood;`;
const MOVE = /* glsl */ `#include <begin_vertex>
float beat = uSeconds * (4.0 + 3.0 * mood.y) + mood.x * 6.283;
float arms = step(${CLAPPING.toFixed(2)}, mood.z);
transformed.y -= reach * (1.0 - arms) * 0.75;
transformed.x += reach * arms * 0.16 * sin(beat);
transformed.y += arms * 0.09 * abs(sin(beat));
transformed.x += 0.03 * position.y * sin(uSeconds * 0.9 + mood.x * 6.283);
vMood = mood.x;`;
const PAINT = /* glsl */ `#include <color_vertex>
vColor.rgb = part > 2.5 ? vec3(0.035, 0.04, 0.06) : part > 1.5 ? instanceColor.rgb * 0.7 : (part > 0.5 ? skinTone : instanceColor.rgb);`;
const LEAVE = /* glsl */ `#include <clipping_planes_fragment>
if (fract(sin(dot(gl_FragCoord.xy + vMood * 91.0, vec2(12.9898, 78.233))) * 43758.5453) * 0.5 + vMood * 0.5 > uPresence) discard;`;

export type CrowdMoment = Readonly<{ seconds: number; presence: number }>;
export type Crowd = Readonly<{ mesh: InstancedMesh; show: (moment: CrowdMoment) => void; leave: () => void }>;

export function createCrowd(shirts: readonly Shirt[], random: Random): Crowd {
  const fans = shirts.filter(() => random() < TAKEN);
  const shape = fanShape();
  const uniforms = { uSeconds: { value: 0 }, uPresence: { value: 1 } };
  const material = new MeshLambertMaterial({ side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${HEADER}`).replace("#include <begin_vertex>", MOVE).replace("#include <color_vertex>", PAINT);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPresence; varying float vMood;").replace("#include <clipping_planes_fragment>", LEAVE);
  };
  const mesh = new InstancedMesh(shape, material, fans.length);
  const place = new Object3D();
  const skins = SKINS.map((skin) => new Color(skin));
  const tones = new Float32Array(fans.length * 3);
  fans.forEach(({ seat: { x, y, z, heading }, color }, index) => {
    place.position.set(x - Math.sin(heading) * BEFORE_BENCH, y - BENCH_ABOVE_FLOOR, z - Math.cos(heading) * BEFORE_BENCH);
    place.rotation.set(0, heading + Math.PI + randomBetween(random, -0.5, 0.5), 0);
    place.scale.setScalar(randomBetween(random, ...HEIGHTS));
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
    mesh.setColorAt(index, new Color(color).multiplyScalar(randomBetween(random, ...SHADES)));
    skins[Math.floor(random() * skins.length)]?.toArray(tones, index * 3);
  });
  shape.setAttribute("skinTone", new InstancedBufferAttribute(tones, 3));
  shape.setAttribute("mood", new InstancedBufferAttribute(Float32Array.from({ length: fans.length * 3 }, () => random()), 3));
  mesh.computeBoundingSphere();
  return {
    mesh,
    show: ({ seconds, presence }) => {
      uniforms.uSeconds.value = seconds;
      uniforms.uPresence.value = presence;
      mesh.visible = presence > 0;
    },
    leave: () => {
      mesh.removeFromParent();
      shape.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}

type Limb = Readonly<{ shape: BufferGeometry; part: number; reach: number }>;

function fanShape(): BufferGeometry {
  const limbs: readonly Limb[] = [
    { shape: tapered(openBox([0.42, 0.62, 0.23], [BOTTOM_FACE])).translate(0, 1.14, 0), part: PART.shirt, reach: 0 },
    { shape: openBox([0.28, 0.84, 0.18], [BOTTOM_FACE, TOP_FACE]).translate(0, 0.42, 0), part: PART.legs, reach: 0 },
    { shape: new OctahedronGeometry(0.135).scale(0.85, 1.05, 0.95).translate(0, 1.6, 0), part: PART.skin, reach: 0 },
    { shape: openBox([0.17, 0.07, 0.2], [BOTTOM_FACE]).translate(0, 1.7, 0), part: PART.hat, reach: 0 },
    ...[-1, 1].map((side): Limb => ({ shape: blade(side), part: PART.skin, reach: 1 })),
  ];
  const flat = limbs.map(({ shape, ...rest }) => ({ ...rest, shape: shape.index === null ? shape : shape.toNonIndexed() }));
  const shape = new BufferGeometry();
  for (const name of ["position", "normal"] as const) shape.setAttribute(name, new Float32BufferAttribute(flat.flatMap((limb) => [...limb.shape.getAttribute(name).array]), 3));
  for (const name of ["part", "reach"] as const) shape.setAttribute(name, new Float32BufferAttribute(flat.flatMap((limb) => Array<number>(limb.shape.getAttribute("position").count).fill(limb[name])), 1));
  return shape;
}

const TOP_FACE = 2;
const BOTTOM_FACE = 3;

function openBox([width, height, depth]: readonly [number, number, number], open: readonly number[]): BufferGeometry {
  const box = new BoxGeometry(width, height, depth);
  const corners = [...(box.index?.array ?? [])].filter((_, index) => !open.includes(Math.floor(index / 6)));
  return box.setIndex(corners);
}

function tapered(shape: BufferGeometry): BufferGeometry {
  const narrower = shape.clone();
  const position = narrower.getAttribute("position");
  for (let corner = 0; corner < position.count; corner++) if (position.getY(corner) < 0) position.setX(corner, position.getX(corner) * WAIST);
  return narrower;
}

function blade(side: number): BufferGeometry {
  const [low, high] = [{ x: side * 0.2, y: 1.36 }, { x: side * 0.27, y: 1.98 }];
  const corners = [[low.x - 0.05, low.y], [low.x + 0.05, low.y], [high.x + 0.04, high.y], [low.x - 0.05, low.y], [high.x + 0.04, high.y], [high.x - 0.04, high.y]] as const;
  const front = corners.flatMap(([x, y]) => [x, y, 0.02]);
  const shape = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(front, 3));
  shape.computeVertexNormals();
  return shape;
}
