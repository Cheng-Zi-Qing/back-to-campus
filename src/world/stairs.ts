import { BoxGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { addSlopedBar } from "../architecture/balustrade";
import type { RunPoint } from "../architecture/balustrade";
import { createMeshKit } from "../architecture/meshKit";
import type { PlanPoint } from "../architecture/parts";
import type { GroundHeight } from "./buildings/massing";
import type { MapSummary } from "./mapPackage";
import { isInsideRing, reachOf, touches } from "./rings";
import type { Ring } from "./rings";

export type Tread = Readonly<{ from: PlanPoint; to: PlanPoint; top: number }>;
export type Flight = Readonly<{ treads: readonly Tread[]; spine: readonly RunPoint[]; width: number }>;

const RISER = 0.165;
const LIFT = 0.03;
const SAMPLE = 0.12;
const LEAST_DROP = 0.3;
const TALL_DROP = 0.8;
const BURIED = 1.2;
const OVERLAP = 0.02;
const SPINE_STEP = 1.6;
const CHEEK = { width: 0.36, high: 0.34 } as const;
const RAIL = { high: 0.68, thick: 0.05 } as const;

export function planStairs({ lines, buildings, terrainCuts }: Pick<MapSummary, "terrainCuts"> & Readonly<{ lines: readonly Pick<MapSummary["lines"][number], "kind" | "bridge" | "tunnel" | "width" | "points">[];  buildings: readonly Readonly<{ ring: Ring }>[] }>, groundAt: GroundHeight): Flight[] {
  const hidden = [...terrainCuts, ...buildings.map(({ ring }) => ring)].map((ring) => ({ ring, reach: reachOf(ring) }));
  return lines
    .filter(({ kind, bridge, tunnel, points }) => kind === "steps" && !bridge && !tunnel && points.length > 1)
    .filter(({ points }) => {
      const around = hidden.filter(({ reach }) => touches(reach, reachOf(points)));
      return !pointsAlong(points, 1).some(({ x, z }) => around.some(({ ring }) => isInsideRing(ring, x, z)));
    })
    .map(({ points, width }) => ({ treads: treadsOf(pointsAlong(points, SAMPLE), groundAt), spine: pointsAlong(points, SPINE_STEP).map(({ x, z }) => ({ x, y: groundAt(x, z), z })), width }))
    .filter(({ spine }) => dropOf(spine) > LEAST_DROP);
}

const dropOf = (spine: readonly RunPoint[]): number => Math.max(...spine.map(({ y }) => y)) - Math.min(...spine.map(({ y }) => y));

function pointsAlong(points: Ring, step: number): PlanPoint[] {
  const inner = points.slice(1).flatMap(([x1, z1], index) => {
    const [x0 = x1, z0 = z1] = points[index] ?? [];
    const count = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    return Array.from({ length: count }, (_, part) => ({ x: x0 + ((x1 - x0) * part) / count, z: z0 + ((z1 - z0) * part) / count }));
  });
  const last = points.at(-1);
  return last === undefined ? inner : [...inner, { x: last[0], z: last[1] }];
}

function treadsOf(points: readonly PlanPoint[], groundAt: GroundHeight): Tread[] {
  const treads: Tread[] = [];
  points.slice(1).forEach((to, index) => {
    const from = points[index] ?? to;
    const top = Math.ceil(Math.max(groundAt(from.x, from.z), groundAt(to.x, to.z)) / RISER) * RISER + LIFT;
    const last = treads.at(-1);
    if (last !== undefined && last.top === top && isStraight(last, to)) treads[treads.length - 1] = { ...last, to };
    else treads.push({ from, to, top });
  });
  return treads;
}

function isStraight({ from, to }: Tread, next: PlanPoint): boolean {
  const [ax, az, bx, bz] = [to.x - from.x, to.z - from.z, next.x - to.x, next.z - to.z];
  return Math.abs(ax * bz - az * bx) < 0.02 * Math.hypot(ax, az) * Math.hypot(bx, bz);
}

export function createStairs(flights: readonly Flight[]): Group {
  const kit = createMeshKit<"stone" | "iron">();
  for (const flight of flights) {
    for (const tread of flight.treads) {
      const along = new Vector3(tread.to.x - tread.from.x, 0, tread.to.z - tread.from.z);
      const length = along.length();
      if (length === 0) continue;
      along.divideScalar(length);
      const placement = new Matrix4().makeBasis(along, new Vector3(0, 1, 0), new Vector3(-along.z, 0, along.x)).setPosition((tread.from.x + tread.to.x) / 2, tread.top - BURIED / 2, (tread.from.z + tread.to.z) / 2);
      kit.add("stone", new BoxGeometry(length + OVERLAP, BURIED, flight.width), placement);
    }
    if (dropOf(flight.spine) > TALL_DROP) for (const side of [-1, 1]) addSide(kit, flight, side);
  }
  const materials = {
    stone: new MeshStandardMaterial({ color: 0xb3aca0, roughness: 0.94 }),
    iron: new MeshStandardMaterial({ color: 0x17191b, roughness: 0.5, metalness: 0.4 }),
  };
  const group = new Group();
  if (flights.length === 0) return group;
  for (const [name, geometry] of kit.build()) {
    const mesh = new Mesh(geometry, materials[name]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function addSide(kit: ReturnType<typeof createMeshKit<"stone" | "iron">>, { spine, width }: Flight, side: number): void {
  const edge = shifted(spine, side * (width / 2 + CHEEK.width / 2));
  edge.slice(1).forEach((to, index) => {
    const from = edge[index] ?? to;
    addSlopedBar((geometry, placement) => kit.add("stone", geometry, placement), { from, to, bottom: -BURIED, top: CHEEK.high, thickness: CHEEK.width });
    addSlopedBar((geometry, placement) => kit.add("iron", geometry, placement), { from, to, bottom: CHEEK.high + RAIL.high - RAIL.thick, top: CHEEK.high + RAIL.high, thickness: RAIL.thick });
  });
  for (const { x, y, z } of edge) kit.add("iron", new BoxGeometry(0.04, RAIL.high, 0.04), new Matrix4().makeTranslation(x, y + CHEEK.high + RAIL.high / 2, z));
}

function shifted(spine: readonly RunPoint[], offset: number): RunPoint[] {
  return spine.map(({ x, y, z }, index) => {
    const [before, after] = [spine[Math.max(0, index - 1)] ?? { x, z }, spine[Math.min(spine.length - 1, index + 1)] ?? { x, z }];
    const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
    return { x: x - ((after.z - before.z) / length) * offset, y, z: z + ((after.x - before.x) / length) * offset };
  });
}
