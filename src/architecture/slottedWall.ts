import type { Ring } from "../world/rings";
import { requirePresent } from "../invariant";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, offsetPath, sweepGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type SlottedWall = Readonly<{ path: readonly PlanPoint[]; foot: number; slotFrom: number; top: number; thick: number; pier: number; slot: number; stone: FacadeMaterial }>;

export function addSlottedWall(kit: Kit, { path, foot, slotFrom, top, thick, pier, slot, stone }: SlottedWall): void {
  const half = thick / 2;
  kit.add(stone, sweepGeometry({ path, closed: false, profile: [{ out: half, y: foot }, { out: half, y: slotFrom }, { out: -half, y: slotFrom }, { out: -half, y: foot }] }));
  for (const [start, end] of [[path[0], path[1]], [path.at(-1), path.at(-2)]]) addEnd(kit, { at: requirePresent(start, "wall end"), next: requirePresent(end, "wall end"), foot, slotFrom, thick, stone });
  const reach = lengthsOf(path);
  const total = requirePresent(reach.at(-1), "wall length");
  const count = Math.max(1, Math.round((total + slot) / (pier + slot)));
  const wide = (total - (count - 1) * slot) / count;
  for (let index = 0; index < count; index++) {
    const start = index * (wide + slot);
    const frame = facadeFrame(spotAt(path, reach, start), spotAt(path, reach, start + wide));
    addBox(kit, frame, stone, { x: frame.width / 2, bottom: slotFrom - 0.02, top, width: frame.width, back: -half, front: half });
  }
}

export function slottedWallRings({ path, thick }: Pick<SlottedWall, "path" | "thick">): readonly Ring[] {
  const [near, far] = [offsetPath(path, false, thick / 2), offsetPath(path, false, -thick / 2)];
  return path.slice(1).map((_, index): Ring => [near[index], near[index + 1], far[index + 1], far[index]].map((spot) => {
    const { x, z } = requirePresent(spot, "wall side");
    return [x, z] as const;
  }));
}

function addEnd(kit: Kit, { at, next, foot, slotFrom, thick, stone }: Readonly<{ at: PlanPoint; next: PlanPoint; foot: number; slotFrom: number; thick: number; stone: FacadeMaterial }>): void {
  const length = Math.hypot(next.x - at.x, next.z - at.z);
  const near = { x: at.x + ((next.x - at.x) * 0.05) / length, z: at.z + ((next.z - at.z) * 0.05) / length };
  const frame = facadeFrame(at, near);
  addBox(kit, frame, stone, { x: frame.width / 2, bottom: foot, top: slotFrom, width: frame.width, back: -thick / 2 + 0.005, front: thick / 2 - 0.005 });
}

const lengthsOf = (path: readonly PlanPoint[]): readonly number[] => path.reduce<readonly number[]>((sums, { x, z }, index) => {
  const before = path[index - 1];
  return before === undefined ? [0] : [...sums, (sums.at(-1) ?? 0) + Math.hypot(x - before.x, z - before.z)];
}, []);

function spotAt(path: readonly PlanPoint[], reach: readonly number[], along: number): PlanPoint {
  const index = Math.min(path.length - 2, Math.max(0, reach.findIndex((length) => length >= along - 1e-9) - 1));
  const [from, to] = [requirePresent(path[index], "wall point"), requirePresent(path[index + 1], "wall point")];
  const [near, far] = [reach[index] ?? 0, reach[index + 1] ?? 1];
  const share = (along - near) / (far - near);
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
}
