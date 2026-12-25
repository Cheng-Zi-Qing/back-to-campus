import { CatmullRomCurve3, TubeGeometry, Vector3 } from "three";
import type { Kit } from "./facade";
import type { PlanPoint } from "./parts";

export type WaveRack = Readonly<{ from: PlanPoint; to: PlanPoint; ground: number; waves: number }>;
const RACK = { tube: 0.03, high: 0.85, sunk: 0.15 } as const;

export function addWaveRack(kit: Kit, { from, to, ground, waves }: WaveRack): void {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const levels = [-RACK.sunk, 0.45, RACK.high - RACK.tube, RACK.high - RACK.tube, 0.45];
  const legs = Array.from({ length: waves }, (_, wave) => [[0, levels[0]], [0, levels[1]], [0.12, levels[2]], [0.38, levels[3]], [0.5, levels[4]], [0.5, 0.2], [0.62, 0.06], [0.88, 0.06], [1, 0.2]].map(([share = 0, y = 0]) => [(wave + share) / (waves - 0.5), wave > 0 && share === 0 && y < 0 ? 0.2 : y] as const)).flat();
  const last = legs.findLastIndex(([share]) => share <= 1 + 1e-9);
  const spots = [...legs.slice(0, last + 1).filter(([share, y], index, all) => index === 0 || share !== all[index - 1]?.[0] || y !== all[index - 1]?.[1]), [1, -RACK.sunk] as const];
  const curve = new CatmullRomCurve3(spots.map(([share, y]) => new Vector3(from.x + dx * share, ground + y, from.z + dz * share)), false, "centripetal");
  kit.add("bronze", new TubeGeometry(curve, waves * 40, RACK.tube, 6, false));
}
