import { CatmullRomCurve3, Vector3 } from "three";
import { requirePresent } from "../invariant";
import type { FacadeMaterial, Kit } from "./facade";
import { offsetPath, quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type WavePoint = Readonly<{ x: number; z: number; high: number }>;
export type WaveWall = Readonly<{ path: readonly WavePoint[]; groundAt: (x: number, z: number) => number; thick: number; material: FacadeMaterial; clear?: number }>;
type Corner = readonly [number, number, number];
const STEP = 0.5;
const SUNK = 0.2;

export function wavePath(path: readonly WavePoint[]): readonly WavePoint[] {
  const curve = new CatmullRomCurve3(path.map(({ x, z, high }) => new Vector3(x, high, z)), false, "centripetal");
  const spans = path.length - 1;
  const inner = path.slice(1).flatMap((to, span) => {
    const from = requirePresent(path[span], "wave point");
    const steps = Math.max(2, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / STEP));
    return Array.from({ length: steps }, (_, step) => {
      const { x, y, z } = curve.getPoint((span + step / steps) / spans);
      return { x, z, high: Math.max(0, y) };
    });
  });
  return [...inner, requirePresent(path.at(-1), "last wave point")];
}

export function addWaveWall(kit: Kit, { path, groundAt, thick, material, clear = -SUNK }: WaveWall): void {
  const line = wavePath(path);
  const [left, right] = [-thick / 2, thick / 2].map((out) => offsetPath(line, false, out)) as [PlanPoint[], PlanPoint[]];
  const at = (side: readonly PlanPoint[], index: number, isTop: boolean): Corner => {
    const [{ x, z }, middle] = [requirePresent(side[index], "wall side"), requirePresent(line[index], "wall middle")];
    return [x, groundAt(middle.x, middle.z) + (isTop ? middle.high : clear), z];
  };
  const face = (side: readonly PlanPoint[], from: number, to: number) => [at(side, from, false), at(side, to, false), at(side, to, true), at(side, from, true)] as const;
  const last = line.length - 1;
  kit.add(material, quadsGeometry([
    ...line.slice(1).flatMap((_, from) => [
      face(right, from, from + 1),
      face(left, from + 1, from),
      [at(right, from, true), at(right, from + 1, true), at(left, from + 1, true), at(left, from, true)] as const,
    ]),
    [at(left, 0, false), at(right, 0, false), at(right, 0, true), at(left, 0, true)],
    [at(right, last, false), at(left, last, false), at(left, last, true), at(right, last, true)],
  ]));
}
