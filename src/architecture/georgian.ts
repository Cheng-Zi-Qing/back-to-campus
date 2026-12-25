import { CylinderGeometry, ExtrudeGeometry, Matrix4, Shape } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { flutedShaft, placedIn, turned } from "./parts";
import type { FacadeFrame } from "./parts";

export type IonicColumn = Readonly<{ x: number; out: number; floor: number; top: number; radius: number; stone: FacadeMaterial }>;
const FLUTES = 20;
const COLUMN = { plinth: 0.35, base: 0.75, capital: 0.95, taper: 0.85 } as const;

export function addIonicColumn(kit: Kit, frame: FacadeFrame, { x, out, floor, top, radius, stone }: IonicColumn): void {
  const [plinth, base, capital] = [COLUMN.plinth * radius, COLUMN.base * radius, COLUMN.capital * radius];
  const square = (bottom: number, upper: number, half: number): void => addBox(kit, frame, stone, { x, bottom, top: upper, width: 2 * half, back: out - half, front: out + half });
  square(floor, floor + plinth, radius * 1.42);
  const ring = [[1.36, 0], [1.4, 0.2], [1.34, 0.42], [1.16, 0.5], [1.14, 0.66], [1.22, 0.78], [1.18, 0.92], [1, 1]] as const;
  kit.add(stone, turned(ring.map(([wide, share]) => [wide * radius, share * base] as const), 28), placedIn(frame, x, floor + plinth, out));
  const foot = floor + plinth + base;
  kit.add(stone, flutedShaft({ height: top - capital - foot, bottomRadius: radius, topRadius: radius * COLUMN.taper, flutes: FLUTES }), placedIn(frame, x, foot, out));
  const neck = top - capital;
  square(neck + capital * 0.3, neck + capital * 0.7, radius * 0.92);
  square(top - capital * 0.3, top, radius * 1.18);
  for (const side of [-1, 1]) {
    const scroll = new CylinderGeometry(radius * 0.42, radius * 0.42, radius * 2.1, 18);
    kit.add(stone, scroll, placedIn(frame, x + side * radius * 0.92, neck + capital * 0.38, out).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
    const eye = new CylinderGeometry(radius * 0.16, radius * 0.16, radius * 2.24, 10);
    kit.add(stone, eye, placedIn(frame, x + side * radius * 0.92, neck + capital * 0.38, out).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
  }
}

export type SplayedLintel = Readonly<{ x: number; bottom: number; width: number; high: number; splay: number; stone: FacadeMaterial }>;
const LINTEL = { out: 0.05, key: 0.1, keyOut: 0.1, keyRise: 0.06 } as const;

export function addSplayedLintel(kit: Kit, frame: FacadeFrame, { x, bottom, width, high, splay, stone }: SplayedLintel): void {
  const wedge = (half: number, spread: number, rise: number): Shape => new Shape().moveTo(-half, 0).lineTo(half, 0).lineTo(half + spread, rise).lineTo(-half - spread, rise).lineTo(-half, 0);
  kit.add(stone, new ExtrudeGeometry(wedge(width / 2, splay, high), { depth: LINTEL.out, bevelEnabled: false }), placedIn(frame, x, bottom, 0));
  kit.add(stone, new ExtrudeGeometry(wedge(LINTEL.key, 0.04, high + LINTEL.keyRise), { depth: LINTEL.keyOut, bevelEnabled: false }), placedIn(frame, x, bottom, 0));
}

const URN = [[0.3, 0], [0.3, 0.1], [0.12, 0.2], [0.14, 0.32], [0.42, 0.5], [0.5, 0.72], [0.56, 0.78], [0.5, 0.84], [0.3, 0.92], [0, 1]] as const;

export function addUrn(kit: Kit, { x, y, z }: Readonly<{ x: number; y: number; z: number }>, { height, stone }: Readonly<{ height: number; stone: FacadeMaterial }>): void {
  kit.add(stone, turned(URN.map(([wide, share]) => [wide * height, share * height] as const), 20), new Matrix4().makeTranslation(x, y, z));
}

export type WoodRailing = Readonly<{ left: number; right: number; floor: number; height: number; material: FacadeMaterial; every?: number; post?: number; picket?: number }>;
const RAILING = { post: 0.18, every: 2, picket: 0.05, spacing: 0.15, cap: 0.08, inset: 0.12 } as const;

export function addWoodRailing(kit: Kit, frame: FacadeFrame, { left, right, floor, height, material, every = RAILING.every, post = RAILING.post, picket = RAILING.picket }: WoodRailing): void {
  const length = right - left;
  const bar = (x: number, width: number, [bottom, top]: readonly [number, number]): void =>
    addBox(kit, frame, material, { x, bottom, top, width, back: -RAILING.inset - width / 2, front: width / 2 - RAILING.inset });
  const spans = Math.max(1, Math.round(length / every));
  for (let index = 0; index <= spans; index++) bar(left + post / 2 + ((length - post) * index) / spans, post, [floor, floor + height + RAILING.cap]);
  const pickets = Math.round(length / RAILING.spacing);
  for (let index = 1; index < pickets; index++) bar(left + (length * index) / pickets, picket, [floor + 0.1, floor + height - 0.06]);
  for (const [bottom, top] of [[0.08, 0.15], [height - 0.08, height]] as const) addBox(kit, frame, material, { x: (left + right) / 2, bottom: floor + bottom, top: floor + top, width: length, back: -RAILING.inset - 0.05, front: 0.05 - RAILING.inset });
}
