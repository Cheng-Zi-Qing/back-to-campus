import { BufferGeometry, Float32BufferAttribute, InstancedMesh, MathUtils, Matrix4 } from "three";
import type { Material } from "three";
import { wearingBark } from "./barkOnTrees";
import type { TreeBark } from "./barkOnTrees";

const { lerp } = MathUtils;
const TURN = Math.PI * 2;
const SIDES = 15;
const RINGS = 9;
const FOOT = { below: -1.6, above: 3.2, inside: 0.8, spreads: 0.62 } as const;
const ROOTS = { count: 5, stand: 0.16, fade: 1.6 } as const;
const BARK_TALL = 1 / TURN;

function reachAt(up: number): number {
  const spread = (1 - MathUtils.clamp(up / FOOT.above, 0, 1)) ** 2.6;
  return FOOT.inside + FOOT.spreads * spread;
}

export function createTreeFoot(): BufferGeometry {
  const [places, normals, uvs, stems, index]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  for (let ring = 0; ring <= RINGS; ring++) {
    const up = lerp(FOOT.below, FOOT.above, ring / RINGS);
    const leans = (reachAt(up) - reachAt(up + 0.1)) / 0.1;
    for (let side = 0; side <= SIDES; side++) {
      const angle = ((side % SIDES) / SIDES) * TURN;
      const root = 1 + ROOTS.stand * Math.max(0, 1 - Math.max(0, up) / ROOTS.fade) * Math.cos(angle * ROOTS.count);
      const reach = reachAt(up) * root;
      places.push(Math.cos(angle) * reach, up, -Math.sin(angle) * reach);
      const long = Math.hypot(1, leans);
      normals.push(Math.cos(angle) / long, leans / long, -Math.sin(angle) / long);
      uvs.push(side / SIDES, up * BARK_TALL);
      stems.push(1, 1);
      if (ring === RINGS || side === SIDES) continue;
      const corner = ring * (SIDES + 1) + side;
      index.push(corner, corner + 1, corner + SIDES + 1, corner + 1, corner + SIDES + 2, corner + SIDES + 1);
    }
  }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(places, 3))
    .setAttribute("normal", new Float32BufferAttribute(normals, 3))
    .setAttribute("uv", new Float32BufferAttribute(uvs, 2))
    .setAttribute("stem", new Float32BufferAttribute(stems, 2))
    .setIndex(index);
}

type Footed = Readonly<{ foot: Matrix4; treeBark: TreeBark }>;

export function standFeet(trees: readonly Footed[], { shape, bark }: Readonly<{ shape: BufferGeometry; bark: Material }>, center: Readonly<{ x: number; z: number }>): readonly InstancedMesh[] {
  if (trees.length === 0) return [];
  const mesh = new InstancedMesh(wearingBark(shape, trees.map(({ treeBark }) => treeBark)), bark, trees.length);
  const recenter = new Matrix4().makeTranslation(-center.x, 0, -center.z);
  trees.forEach(({ foot }, index) => mesh.setMatrixAt(index, recenter.clone().multiply(foot)));
  mesh.receiveShadow = true;
  return [mesh];
}
