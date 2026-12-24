import { BoxGeometry, Matrix4, Quaternion, Vector3 } from "three";
import { requirePresent } from "../invariant";
import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type LeaningWall = Readonly<{ foot: readonly PlanPoint[]; head: readonly PlanPoint[]; bottom: number; top: number }>;
type Levels = Readonly<{ from: number; to: number }>;
type Edge = readonly [from: PlanPoint, to: PlanPoint];
const BAR = 0.1;
const ONE = new Vector3(1, 1, 1);

export function leaningPathAt({ foot, head, bottom, top }: LeaningWall, level: number): readonly PlanPoint[] {
  const share = (level - bottom) / (top - bottom);
  return foot.map((low, index) => {
    const high = requirePresent(head[index], "head point above each foot point");
    return { x: low.x + (high.x - low.x) * share, z: low.z + (high.z - low.z) * share };
  });
}

const edgesOf = (path: readonly PlanPoint[]): readonly Edge[] => path.slice(1).map((to, index): Edge => [path[index] ?? to, to]);
const lifted = ({ x, z }: PlanPoint, y: number): Vector3 => new Vector3(x, y, z);

export function leaningFrame(wall: LeaningWall, { edge, level }: Readonly<{ edge: number; level: number }>): FacadeFrame {
  const [from, to] = requirePresent(edgesOf(leaningPathAt(wall, level))[edge], "edge of a leaning wall");
  const [, above] = requirePresent(edgesOf(leaningPathAt(wall, wall.top))[edge], "head of a leaning wall");
  const [origin, end] = [lifted(to, level), lifted(from, level)];
  const along = end.clone().sub(origin);
  const width = along.length();
  along.normalize();
  const upSlope = lifted(above, wall.top).sub(origin);
  upSlope.addScaledVector(along, -upSlope.dot(along)).normalize();
  return { width, matrix: new Matrix4().makeBasis(along, upSlope, along.clone().cross(upSlope)).setPosition(origin) };
}

export function addLeaningBand(kit: Kit, wall: LeaningWall, { from, to, material }: Levels & Readonly<{ material: FacadeMaterial }>): void {
  const high = edgesOf(leaningPathAt(wall, to));
  const quads = edgesOf(leaningPathAt(wall, from)).map(([lowFrom, lowTo], index) => {
    const [highFrom, highTo] = high[index] ?? [lowFrom, lowTo];
    return [[lowTo.x, from, lowTo.z], [lowFrom.x, from, lowFrom.z], [highFrom.x, to, highFrom.z], [highTo.x, to, highTo.z]] as const;
  });
  kit.add(material, quadsGeometry(quads));
}

export function addLeaningGlass(kit: Kit, wall: LeaningWall, { from, to, pane, frameMaterial }: Levels & Readonly<{ pane: number; frameMaterial: FacadeMaterial }>): void {
  addLeaningBand(kit, wall, { from, to, material: "groundFacingGlass" });
  const high = edgesOf(leaningPathAt(wall, to));
  edgesOf(leaningPathAt(wall, from)).forEach(([lowFrom, lowTo], index) => {
    const [highFrom, highTo] = high[index] ?? [lowFrom, lowTo];
    const [a, b, c, d] = [lifted(lowFrom, from), lifted(lowTo, from), lifted(highFrom, to), lifted(highTo, to)];
    const columns = Math.max(1, Math.round(a.distanceTo(b) / pane));
    for (let column = 0; column <= columns; column++) addBar(kit, frameMaterial, [a.clone().lerp(b, column / columns), c.clone().lerp(d, column / columns)]);
    addBar(kit, frameMaterial, [a, b]);
    addBar(kit, frameMaterial, [a.clone().lerp(c, 0.68), b.clone().lerp(d, 0.68)]);
  });
}

export function addBar(kit: Kit, material: FacadeMaterial, [start, end]: readonly [Vector3, Vector3]): void {
  const along = end.clone().sub(start);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), along.clone().normalize());
  kit.add(material, new BoxGeometry(BAR, BAR, along.length()), new Matrix4().compose(start.clone().lerp(end, 0.5), turn, ONE));
}
