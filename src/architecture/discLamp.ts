import { addRoundColumns } from "./curvedBands";
import type { Kit } from "./facade";
import type { PlanPoint } from "./parts";
import { addDisc } from "./romanesque";

export type DiscLamp = Readonly<{ spot: PlanPoint; foot: number; high: number }>;
const BASE = { radius: 0.32, high: 0.7 } as const;
const LANTERN = { radius: 0.16, high: 0.5 } as const;
const DISC = { radius: 0.62, thick: 0.05 } as const;

export function addDiscLamp(kit: Kit, { spot, foot, high }: DiscLamp): void {
  const top = foot + high;
  addDisc(kit, spot, { material: "concrete", radius: BASE.radius, bottom: foot - 0.3, top: foot + BASE.high });
  addRoundColumns(kit, { spots: [spot], radius: 0.075, bottom: foot + BASE.high, top: top - LANTERN.high, material: "bronze" });
  addDisc(kit, spot, { material: "frostedGlass", radius: LANTERN.radius, bottom: top - LANTERN.high, top: top - DISC.thick });
  addDisc(kit, spot, { material: "precast", radius: DISC.radius, bottom: top - DISC.thick, top });
}
