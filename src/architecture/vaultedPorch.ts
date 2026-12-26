import { CircleGeometry, Matrix4 } from "three";
import { addBox, addCurtain, addGlassDoors } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { addPlate } from "./foldedPavilion";
import { setBack } from "./glazedWall";
import { quadsGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

type Vault = Readonly<{ from: number; to: number; spring: number; crown: number; back: number; front: number }>;
type Support = Readonly<{ x: number; top: number; back: number; front: number; wide?: number }>;
export type VaultedPorch = Readonly<{
  floor: number; foot: number; vault: Vault; slab: Support; pier: Support;
  doors: Readonly<{ from: number; to: number; back: number }>; curtainFrame: FacadeMaterial;
}>;

const STEPS = 20;
const THICK = 0.38;
const SLAB_WIDE = 0.8;
const PIER_WIDE = 1.35;
const DOOR = { head: 2.5, apart: 1.15 } as const;
const JOINT = { pitch: 0.75, high: 0.02, out: 0.004 } as const;
const LIGHT = { radius: 0.13, sides: 10, below: 0.03, shares: [0.3, 0.5, 0.7] } as const;

export function vaultHeightAt({ from, to, spring, crown }: Vault, x: number): number {
  const half = (to - from) / 2;
  const rise = crown - spring;
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  return crown - radius + Math.sqrt(radius ** 2 - (x - from - half) ** 2);
}

export function addVaultedPorch(kit: Kit, frame: FacadeFrame, porch: VaultedPorch): void {
  addVault(kit, frame, porch.vault);
  for (const [support, wide] of [[porch.slab, SLAB_WIDE], [porch.pier, PIER_WIDE]] as const) addSupport(kit, frame, { ...support, wide: support.wide ?? wide, foot: porch.foot });
  addDoorWall(kit, setBack(frame, -porch.doors.back), porch);
}

function addVault(kit: Kit, frame: FacadeFrame, vault: Vault): void {
  const { from, to, back, front } = vault;
  const xs = Array.from({ length: STEPS + 1 }, (_, step) => from + ((to - from) * step) / STEPS);
  const spans = xs.slice(1).map((x, index) => {
    const before = xs[index] ?? x;
    return { x0: before, x1: x, y0: vaultHeightAt(vault, before), y1: vaultHeightAt(vault, x) };
  });
  const lids = spans.map(({ x0, x1, y0, y1 }) => [[x0, y0, front], [x1, y1, front], [x1, y1, back], [x0, y0, back]] as const);
  const faces = spans.map(({ x0, x1, y0, y1 }) => [[x0, y0 - THICK, front], [x1, y1 - THICK, front], [x1, y1, front], [x0, y0, front]] as const);
  const backs = spans.map(({ x0, x1, y0, y1 }) => [[x1, y1 - THICK, back], [x0, y0 - THICK, back], [x0, y0, back], [x1, y1, back]] as const);
  const edges = [from, to].map((x) => {
    const top = vaultHeightAt(vault, x);
    return [[x, top - THICK, back], [x, top - THICK, front], [x, top, front], [x, top, back]] as const;
  });
  kit.add("lightMetal", quadsGeometry([...lids, ...faces, ...backs, ...edges]), frame.matrix);
  kit.add("bronzePanel", quadsGeometry(spans.map(({ x0, x1, y0, y1 }) => [[x0, y0 - THICK, back], [x1, y1 - THICK, back], [x1, y1 - THICK, front], [x0, y0 - THICK, front]] as const)), frame.matrix);
  for (const share of LIGHT.shares) {
    const x = from + (to - from) * share;
    const spot = new Matrix4().makeTranslation(x, vaultHeightAt(vault, x) - THICK - LIGHT.below, (back + front) / 2).multiply(new Matrix4().makeRotationX(Math.PI / 2));
    kit.add("downlight", new CircleGeometry(LIGHT.radius, LIGHT.sides), frame.matrix.clone().multiply(spot));
  }
}

function addSupport(kit: Kit, frame: FacadeFrame, { x, top, back, front, wide, foot }: Support & Readonly<{ wide: number; foot: number }>): void {
  addBox(kit, frame, "sandPrecast", { x, bottom: foot, top, width: wide, back, front });
  for (let level = foot + JOINT.pitch; level < top - 0.1; level += JOINT.pitch) {
    addBox(kit, frame, "concrete", { x, bottom: level, top: level + JOINT.high, width: wide + 2 * JOINT.out, back: back - JOINT.out, front: front + JOINT.out });
  }
}

function addDoorWall(kit: Kit, wall: FacadeFrame, { floor, vault, doors: { from, to }, curtainFrame }: VaultedPorch): void {
  const width = to - from;
  const middle = (from + to) / 2;
  const ceilingAt = (x: number): number => vaultHeightAt(vault, x) - THICK;
  const head = Math.min(ceilingAt(from), ceilingAt(to), floor + DOOR.head + 0.6);
  addCurtain(kit, wall, { left: from, right: to, bottom: floor, top: head, columns: 7, rows: 1, frameMaterial: curtainFrame });
  addBox(kit, wall, curtainFrame, { x: middle, bottom: floor + DOOR.head, top: floor + DOOR.head + 0.12, width, back: 0.08, front: 0.2 });
  for (const side of [-1, 1]) addGlassDoors(kit, wall, { x: middle + side * DOOR.apart, floor, frameMaterial: curtainFrame });
  const arch = Array.from({ length: STEPS + 1 }, (_, step) => {
    const x = to - (width * step) / STEPS;
    return [x, Math.max(head, ceilingAt(x))] as const;
  });
  addPlate(kit, wall, { material: "panel", outline: [[from, head], [to, head], ...arch], depth: 0.1 });
}
