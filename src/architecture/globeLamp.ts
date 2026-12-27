import { SphereGeometry } from "three";
import { addRoundColumns } from "./curvedBands";
import { addBox } from "./facade";
import type { Kit } from "./facade";
import { facadeFrame } from "./parts";
import type { PlanPoint } from "./parts";
import { addDisc } from "./romanesque";

export type GlobeLamp = Readonly<{ spot: PlanPoint; foot: number; high: number; globes?: "five" | "three" }>;
const GLOBE = { radius: 0.24, below: 0.48, out: 0.5, segments: 14, rings: 10 } as const;
const POST = { radius: 0.06, sunk: 0.2 } as const;
const BASE = { radius: 0.17, high: 0.55 } as const;
const ARM = 0.05;

export function addGlobeLamp(kit: Kit, { spot, foot, high, globes = "five" }: GlobeLamp): void {
  const middle = foot + high - GLOBE.radius;
  const lower = middle - GLOBE.below;
  const seat = lower - GLOBE.radius;
  addDisc(kit, spot, { material: "bronze", radius: BASE.radius, bottom: foot - POST.sunk, top: foot + BASE.high });
  addRoundColumns(kit, { spots: [spot], radius: POST.radius, bottom: foot + BASE.high, top: middle - GLOBE.radius, material: "bronze" });
  const frame = facadeFrame({ x: spot.x - GLOBE.out, z: spot.z }, { x: spot.x + GLOBE.out, z: spot.z });
  addBox(kit, frame, "bronze", { x: GLOBE.out, width: 2 * GLOBE.out, bottom: seat - ARM, top: seat, back: -ARM / 2, front: ARM / 2 });
  if (globes === "five") addBox(kit, frame, "bronze", { x: GLOBE.out, width: ARM, bottom: seat - ARM, top: seat, back: -GLOBE.out, front: GLOBE.out });
  const row = [[0, middle, 0], [GLOBE.out, lower, 0], [-GLOBE.out, lower, 0]] as const;
  const across = [[0, lower, GLOBE.out], [0, lower, -GLOBE.out]] as const;
  for (const [east, level, south] of globes === "five" ? [...row, ...across] : row) kit.add("opalGlobe", new SphereGeometry(GLOBE.radius, GLOBE.segments, GLOBE.rings).translate(spot.x + east, level, spot.z + south));
}
