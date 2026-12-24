import type { Ring } from "../rings";
import { stationsAlong, subdivide } from "./ribbon";
import type { Station } from "./ribbon";

export type Ramp = readonly [number, number, number];
export type KerbStation = Station & Readonly<{ rise: number }>;

export const KERB = { rise: 0.15, lowered: 0.015, width: 0.15, verge: 1.7 } as const;
const STEP = 1.2;
const FLARE = 1.1;
const RAMP_CELL = 12;

export type RampIndex = ReadonlyMap<string, readonly Ramp[]>;

const cellOf = (value: number): number => Math.floor(value / RAMP_CELL);

export function indexRamps(ramps: readonly Ramp[]): RampIndex {
  const cells = new Map<string, Ramp[]>();
  for (const ramp of ramps) {
    const key = `${cellOf(ramp[0])},${cellOf(ramp[1])}`;
    cells.set(key, [...(cells.get(key) ?? []), ramp]);
  }
  return cells;
}

export function kerbRise(ramps: RampIndex, x: number, z: number): number {
  const shares = [-1, 0, 1].flatMap((right) =>
    [-1, 0, 1].flatMap((down) =>
      (ramps.get(`${cellOf(x) + right},${cellOf(z) + down}`) ?? []).map(([rampX, rampZ, width]) => (Math.hypot(x - rampX, z - rampZ) - width / 2) / FLARE),
    ),
  );
  const share = Math.min(1, Math.max(0, Math.min(1, ...shares)));
  return KERB.rise - (KERB.rise - KERB.lowered) * (1 - share);
}

export function planKerb(points: Ring, ramps: RampIndex): KerbStation[] {
  return stationsAlong(subdivide(points, STEP)).map((station) => ({ ...station, rise: kerbRise(ramps, station.x, station.z) }));
}
