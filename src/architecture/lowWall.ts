import type { FacadeMaterial, Kit } from "./facade";
import { offsetPath, quadsGeometry, sweepGeometry } from "./parts";
import type { PlanPoint, ProfilePoint } from "./parts";

export type LowWall = Readonly<{ path: readonly PlanPoint[]; foot: number; top: number; thick?: number; wall: FacadeMaterial; coping: FacadeMaterial }>;

export const LOW_WALL = { thick: 0.35, coping: 0.12, lip: 0.05 } as const;

export function addLowWall(kit: Kit, { path, foot, top, thick = LOW_WALL.thick, wall, coping }: LowWall): void {
  const half = thick / 2;
  addRun(kit, wall, path, [{ out: half, y: foot }, { out: half, y: top }, { out: -half, y: top }, { out: -half, y: foot }]);
  const [past, crown] = [half + LOW_WALL.lip, top + LOW_WALL.coping];
  addRun(kit, coping, path, [{ out: -past, y: top }, { out: past, y: top }, { out: past, y: crown }, { out: -past, y: crown }, { out: -past, y: top }]);
}

function addRun(kit: Kit, material: FacadeMaterial, path: readonly PlanPoint[], profile: readonly ProfilePoint[]): void {
  kit.add(material, sweepGeometry({ path, closed: false, profile }));
  const heights = profile.map(({ y }) => y);
  const outs = profile.map(({ out }) => out);
  const [bottom, top, near, far] = [Math.min(...heights), Math.max(...heights), Math.min(...outs), Math.max(...outs)];
  const ends = [near, far].map((out) => offsetPath(path, false, out));
  const cap = (index: number, isStart: boolean) => {
    const [a, b] = isStart ? [ends[0]?.at(index), ends[1]?.at(index)] : [ends[1]?.at(index), ends[0]?.at(index)];
    return a === undefined || b === undefined ? [] : [[[b.x, bottom, b.z], [a.x, bottom, a.z], [a.x, top, a.z], [b.x, top, b.z]] as const];
  };
  kit.add(material, quadsGeometry([...cap(0, true), ...cap(-1, false)]));
}
