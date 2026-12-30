import { addRoundColumns } from "./curvedBands";
import { addBox, frameOf } from "./facade";
import type { FacadeMaterial, Kit, Plot } from "./facade";
import { addWoodRailing } from "./georgian";
import type { PlanPoint } from "./parts";
import { alongFace, frameOn } from "./planFace";
import type { PlanFace } from "./planFace";

const SIDES = ["north", "east", "south", "west"] as const;
const COLUMN = { base: 0.12, cap: 0.1, neck: 0.05, wide: 1.32 } as const;
const PICKET = { post: 0.09, thin: 0.035 } as const;

export function addPlotBox(kit: Kit, material: FacadeMaterial, { x, z }: Plot, [bottom, top]: readonly [bottom: number, top: number]): void {
  const frame = frameOf({ x, z }, "north");
  addBox(kit, frame, material, { x: frame.width / 2, width: frame.width, bottom, top, back: z[0] - z[1], front: 0 });
}

const widened = ({ x, z }: Plot, past: number): Plot => ({ x: [x[0] - past, x[1] + past], z: [z[0] - past, z[1] + past] });

export type TuscanColumns = Readonly<{ spots: readonly PlanPoint[]; radius: number; bottom: number; top: number; material: FacadeMaterial }>;

export function addTuscanColumns(kit: Kit, { spots, radius, bottom, top, material }: TuscanColumns): void {
  addRoundColumns(kit, { spots, radius, bottom: bottom + COLUMN.base, top: top - COLUMN.cap, material });
  addRoundColumns(kit, { spots, radius: radius * 1.15, bottom: top - COLUMN.cap - COLUMN.neck, top: top - COLUMN.cap, material });
  const half = radius * COLUMN.wide;
  for (const { x, z } of spots) {
    const plot = { x: [x - half, x + half], z: [z - half, z + half] } as const;
    addPlotBox(kit, material, plot, [bottom, bottom + COLUMN.base]);
    addPlotBox(kit, material, plot, [top - COLUMN.cap, top]);
  }
}

export type FlatPorchRoof = Readonly<{ plot: Plot; soffit: number; top: number; cornice: Readonly<{ high: number; past: number }>; material: FacadeMaterial; roof: FacadeMaterial }>;

export function addFlatPorchRoof(kit: Kit, { plot, soffit, top, cornice: { high, past }, material, roof }: FlatPorchRoof): void {
  addPlotBox(kit, material, plot, [soffit, top - high]);
  addPlotBox(kit, material, widened(plot, past), [top - high, top]);
  addPlotBox(kit, roof, widened(plot, past - 0.05), [top, top + 0.02]);
}

export type Balcony = Readonly<{ face: PlanFace; from: number; to: number; out: number; floor: number; thick: number; rail: number; material: FacadeMaterial; floorMaterial?: FacadeMaterial }>;

export function addBalcony(kit: Kit, { face, from, to, out, floor, thick, rail, material, floorMaterial = material }: Balcony): void {
  const outward = face.side === "south" || face.side === "east" ? 1 : -1;
  const [near, far] = [Math.min(face.at, face.at + outward * out), Math.max(face.at, face.at + outward * out)];
  const isAlongX = face.side === "north" || face.side === "south";
  const plot: Plot = isAlongX ? { x: [from, to], z: [near, far] } : { x: [near, far], z: [from, to] };
  addPlotBox(kit, floorMaterial, plot, [floor - thick, floor]);
  for (const side of SIDES.filter((name) => isOpenSide(face, name))) {
    const frame = frameOf(plot, side);
    addWoodRailing(kit, frame, { left: 0, right: frame.width, floor, height: rail, material, every: 20, post: PICKET.post, picket: PICKET.thin });
  }
}

const OPPOSITE = { north: "south", south: "north", east: "west", west: "east" } as const;
const isOpenSide = (face: PlanFace, side: (typeof SIDES)[number]): boolean => side !== OPPOSITE[face.side];

export type Chimney = Readonly<{ plot: Plot; foot: number; top: number; material: FacadeMaterial; cap: Readonly<{ high: number; past: number; material: FacadeMaterial }> }>;

export function addChimney(kit: Kit, { plot, foot, top, material, cap }: Chimney): void {
  addPlotBox(kit, material, plot, [foot, top - cap.high]);
  addPlotBox(kit, cap.material, widened(plot, cap.past), [top - cap.high, top]);
}

export type EaveBlocks = Readonly<{ face: PlanFace; from: number; to: number; top: number; every: number; size: Readonly<{ wide: number; high: number; out: number }>; material: FacadeMaterial }>;

export function addEaveBlocks(kit: Kit, { face, from, to, top, every, size: { wide, high, out }, material }: EaveBlocks): void {
  const count = Math.max(1, Math.round((to - from) / every));
  for (let index = 0; index < count; index++) addBox(kit, frameOn(face), material, { x: alongFace(face, from + ((index + 0.5) * (to - from)) / count), width: wide, bottom: top - high, top, back: 0, front: out });
}
