import { CylinderGeometry } from "three";
import type { FacadeMaterial, Kit, Plot } from "./facade";
import { boxBetween } from "./parts";

export type Bookcases = Readonly<{ plot: Plot; floor: number; along: "x" | "z"; frame: FacadeMaterial; books: readonly FacadeMaterial[]; seed: number }>;
export type Desks = Readonly<{ plot: Plot; floor: number; along: "x" | "z"; top: FacadeMaterial; screen: FacadeMaterial; chair: FacadeMaterial }>;
type Seat = Readonly<{ x: number; z: number; floor: number; material: FacadeMaterial }>;

const CASE = { high: 2.15, shelves: 5, plinth: 0.12, bay: 0.95, wall: 0.03 } as const;
const TABLE = { high: 0.74, thick: 0.04, sides: 20 } as const;
const CHAIR = { wide: 0.46, seat: 0.45, back: 0.86, thick: 0.05 } as const;
const ARMCHAIR = { wide: 0.86, seat: 0.42, arm: 0.6, back: 0.82, side: 0.16 } as const;
const DESK_PITCH = 1.3;

const scattered = (seed: number): number => {
  const wild = Math.sin(seed * 12.9898) * 43758.5453;
  return wild - Math.floor(wild);
};
const turnable = (along: "x" | "z") => (from: readonly [number, number, number], to: readonly [number, number, number]) =>
  along === "x" ? boxBetween([from[0], from[1], from[2]], [to[0], to[1], to[2]]) : boxBetween([from[2], from[1], from[0]], [to[2], to[1], to[0]]);

export function addBookcases(kit: Kit, { plot, floor, along, frame, books, seed }: Bookcases): void {
  const [[start, end], [near, far]] = along === "x" ? [plot.x, plot.z] : [plot.z, plot.x];
  const box = turnable(along);
  const bays = Math.max(1, Math.round((end - start) / CASE.bay));
  const [wide, rise] = [(end - start) / bays, (CASE.high - CASE.plinth) / CASE.shelves];
  const middle = (near + far) / 2;
  kit.add(frame, box([start, floor, middle - 0.02], [end, floor + CASE.high, middle + 0.02]));
  for (const at of [start, end]) kit.add(frame, box([at - CASE.wall, floor, near], [at + CASE.wall, floor + CASE.high, far]));
  for (let shelf = 0; shelf <= CASE.shelves; shelf++) kit.add(frame, box([start, floor + CASE.plinth + shelf * rise - CASE.wall, near], [end, floor + CASE.plinth + shelf * rise, far]));
  for (let bay = 0; bay < bays; bay++) for (let shelf = 0; shelf < CASE.shelves; shelf++) {
    const luck = scattered(seed + bay * 7.3 + shelf * 31.7);
    const material = books[Math.floor(luck * books.length)] ?? frame;
    const [from, bottom] = [start + bay * wide + 0.03, floor + CASE.plinth + shelf * rise];
    kit.add(material, box([from, bottom, near + 0.05], [from + wide * (0.7 + 0.26 * scattered(luck * 91)), bottom + rise * (0.62 + 0.2 * luck), far - 0.05]));
  }
}

export function addRoundTable(kit: Kit, { x, z, floor, radius, top, leg }: Readonly<{ x: number; z: number; floor: number; radius: number; top: FacadeMaterial; leg: FacadeMaterial }>): void {
  kit.add(top, new CylinderGeometry(radius, radius, TABLE.thick, TABLE.sides).translate(x, floor + TABLE.high - TABLE.thick / 2, z));
  kit.add(leg, new CylinderGeometry(0.05, 0.05, TABLE.high - TABLE.thick, 8).translate(x, floor + (TABLE.high - TABLE.thick) / 2, z));
  kit.add(leg, new CylinderGeometry(radius * 0.5, radius * 0.5, 0.03, TABLE.sides).translate(x, floor + 0.015, z));
}

export function addChair(kit: Kit, { x, z, floor, material, faces }: Seat & Readonly<{ faces: "north" | "south" | "east" | "west" }>): void {
  const half = CHAIR.wide / 2;
  kit.add(material, boxBetween([x - half, floor + CHAIR.seat - CHAIR.thick, z - half], [x + half, floor + CHAIR.seat, z + half]));
  for (const dx of [-half, half - 0.03]) for (const dz of [-half, half - 0.03]) kit.add(material, boxBetween([x + dx, floor, z + dz], [x + dx + 0.03, floor + CHAIR.seat, z + dz + 0.03]));
  const [low, high] = [floor + CHAIR.seat + 0.1, floor + CHAIR.back];
  const side = faces === "north" || faces === "west" ? 1 : -1;
  const [near, far] = side > 0 ? [half - CHAIR.thick, half] : [-half, -half + CHAIR.thick];
  kit.add(material, faces === "north" || faces === "south" ? boxBetween([x - half, low, z + near], [x + half, high, z + far]) : boxBetween([x + near, low, z - half], [x + far, high, z + half]));
}

export function addTableSet(kit: Kit, { x, z, floor, top, chair }: Readonly<{ x: number; z: number; floor: number; top: FacadeMaterial; chair: FacadeMaterial }>): void {
  addRoundTable(kit, { x, z, floor, radius: 0.55, top, leg: chair });
  addChair(kit, { x, z: z - 0.8, floor, material: chair, faces: "south" });
  addChair(kit, { x, z: z + 0.8, floor, material: chair, faces: "north" });
  addChair(kit, { x: x - 0.8, z, floor, material: chair, faces: "east" });
  addChair(kit, { x: x + 0.8, z, floor, material: chair, faces: "west" });
}

export function addArmchair(kit: Kit, { x, z, floor, material, faces }: Seat & Readonly<{ faces: "east" | "west" }>): void {
  const { wide, seat, arm, back, side } = ARMCHAIR;
  const half = wide / 2;
  kit.add(material, boxBetween([x - half, floor + 0.1, z - half + side], [x + half, floor + seat, z + half - side]));
  for (const from of [-half, half - side]) kit.add(material, boxBetween([x - half, floor + 0.1, z + from], [x + half, floor + arm, z + from + side]));
  const from = faces === "west" ? half - side : -half;
  kit.add(material, boxBetween([x + from, floor + 0.1, z - half], [x + from + side, floor + back, z + half]));
}

export function addDesks(kit: Kit, { plot, floor, along, top, screen, chair }: Desks): void {
  const [[start, end], [near, far]] = along === "x" ? [plot.x, plot.z] : [plot.z, plot.x];
  const box = turnable(along);
  const middle = (near + far) / 2;
  kit.add(top, box([start, floor + 0.7, near], [end, floor + 0.74, far]));
  kit.add(top, box([start, floor, middle - 0.03], [end, floor + 1.12, middle + 0.03]));
  const count = Math.floor((end - start) / DESK_PITCH);
  for (let index = 0; index < count; index++) for (const side of [-1, 1]) {
    const at = start + (index + 0.5) * ((end - start) / count);
    const across = (from: number, to: number): readonly [number, number] => (side > 0 ? [middle + from, middle + to] : [middle - to, middle - from]);
    const [back, front] = across(0.16, 0.2);
    kit.add(screen, box([at - 0.27, floor + 0.84, back], [at + 0.27, floor + 1.17, front]));
    const [behind, before] = across(0.12, 0.26);
    kit.add(screen, box([at - 0.09, floor + 0.74, behind], [at + 0.09, floor + 0.84, before]));
    const seat = middle + side * ((far - near) / 2 + 0.3);
    addChair(kit, along === "x" ? { x: at, z: seat, floor, material: chair, faces: side > 0 ? "north" : "south" } : { x: seat, z: at, floor, material: chair, faces: side > 0 ? "west" : "east" });
  }
}
