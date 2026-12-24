import { BoxGeometry, CylinderGeometry } from "three";
import { addBox } from "./facade";
import type { Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

type Standing = Readonly<{ along: number; out: number; foot: number; top: number }>;
export type BarrierArm = Readonly<{ from: number; to: number; out: number; height: number }>;
export type GateIsland = Readonly<{
  along: number; width: number; back: number; front: number; foot: number; top: number;
  posts: readonly Standing[]; cabinets: readonly Standing[]; arms: readonly BarrierArm[];
}>;
const POST = { radius: 0.085, bands: [0.12, 0.42], bandHigh: 0.04 } as const;
const CABINET = { wide: 0.42, lid: 0.06 } as const;
const ARM = { high: 0.1, thick: 0.04, stripe: 0.32, every: 0.8 } as const;
const BASE = { wide: 0.75, high: 0.45, topShare: 0.3 } as const;
const PANEL = { wide: 0.55, high: 0.62, redShare: 0.4 } as const;

export function addGuardPost(kit: Kit, frame: FacadeFrame, { along, out, foot, top }: Standing): void {
  kit.add("goldPanel", new CylinderGeometry(POST.radius, POST.radius, top - foot, 12), placedIn(frame, along, (top + foot) / 2, out));
  for (const below of POST.bands) kit.add("paleMetal", new CylinderGeometry(POST.radius + 0.004, POST.radius + 0.004, POST.bandHigh, 12), placedIn(frame, along, top - below, out));
}

export function addGateIsland(kit: Kit, frame: FacadeFrame, { along, width, back, front, foot, top, posts, cabinets, arms }: GateIsland): void {
  addBox(kit, frame, "concrete", { x: along, bottom: foot, top, width, back, front });
  for (const post of posts) addGuardPost(kit, frame, post);
  for (const { along: x, out, foot: bottom, top: lid } of cabinets) {
    addBox(kit, frame, "bronze", { x, bottom, top: lid - CABINET.lid, width: CABINET.wide, back: out - CABINET.wide / 2, front: out + CABINET.wide / 2 });
    addBox(kit, frame, "steel", { x, bottom: lid - CABINET.lid, top: lid, width: CABINET.wide + 0.06, back: out - CABINET.wide / 2 - 0.03, front: out + CABINET.wide / 2 + 0.03 });
  }
  for (const arm of arms) addBarrierArm(kit, frame, arm);
}

function addBarrierArm(kit: Kit, frame: FacadeFrame, { from, to, out, height }: BarrierArm): void {
  const [start, end] = [Math.min(from, to), Math.max(from, to)];
  addBox(kit, frame, "paleMetal", { x: (start + end) / 2, bottom: height - ARM.high / 2, top: height + ARM.high / 2, width: end - start, back: out - ARM.thick / 2, front: out + ARM.thick / 2 });
  const stripes = Math.floor((end - start) / ARM.every);
  for (let stripe = 0; stripe < stripes; stripe++) {
    kit.add("bronze", new BoxGeometry(ARM.stripe, ARM.high, ARM.thick + 0.01), placedIn(frame, start + (stripe + 0.5) * ARM.every, height, out));
  }
}

export function addStreetSign(kit: Kit, frame: FacadeFrame, { along, out, foot, top }: Standing): void {
  const quarter = Math.SQRT1_2;
  const base = new CylinderGeometry(BASE.wide * BASE.topShare * quarter, BASE.wide * quarter, BASE.high, 4).rotateY(Math.PI / 4);
  kit.add("bronze", base, placedIn(frame, along, foot + BASE.high / 2, out));
  addBox(kit, frame, "bronze", { x: along, bottom: foot + BASE.high, top, width: 0.05, back: out - 0.03, front: out + 0.02 });
  const split = top - PANEL.high * PANEL.redShare;
  addBox(kit, frame, "redPanel", { x: along, bottom: split, top, width: PANEL.wide, back: out + 0.02, front: out + 0.04 });
  addBox(kit, frame, "paleMetal", { x: along, bottom: top - PANEL.high, top: split, width: PANEL.wide, back: out + 0.02, front: out + 0.04 });
}
