import { InvariantError } from "../invariant";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn, quadsGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

type Storey = Readonly<{ bottom: number; top: number }>;
export type LouverScreen = Readonly<{
  bays: readonly (readonly [number, number])[]; storeys: readonly Storey[]; blade: FacadeMaterial; carrier: FacadeMaterial;
}>;
const BLADE = { apart: 0.31, out: 0.13, shut: 1.04, open: 0.62, shutRows: 3 } as const;
const PANEL = 1.1;
const GAP = 0.06;
const CARRIER = { wide: 0.05, back: -0.09, front: -0.01 } as const;

export function addLouverScreen(kit: Kit, frame: FacadeFrame, { bays, storeys, blade, carrier }: LouverScreen): void {
  if (bays.some(([left, right]) => right - left <= 2 * GAP)) throw new InvariantError("a bay of louvers has no width");
  const rows = storeys.flatMap(rowsOf);
  kit.add(blade, quadsGeometry(bays.flatMap(([left, right]) => rows.map(({ top, drop }) => {
    const [from, to] = [left + GAP, right - GAP];
    return [[from, top - drop, BLADE.out], [to, top - drop, BLADE.out], [to, top, 0], [from, top, 0]] as const;
  }))), placedIn(frame, 0, 0, 0));
  for (const [left, right] of bays) {
    const panels = Math.max(1, Math.round((right - left) / PANEL));
    for (let index = 0; index <= panels; index++) {
      const x = left + GAP + ((right - left - 2 * GAP) * index) / panels;
      for (const { bottom, top } of storeys) addBox(kit, frame, carrier, { x, bottom, top, width: CARRIER.wide, back: CARRIER.back, front: CARRIER.front });
    }
  }
}

function rowsOf({ bottom, top }: Storey): readonly Readonly<{ top: number; drop: number }>[] {
  const count = Math.max(1, Math.round((top - bottom) / BLADE.apart));
  const apart = (top - bottom) / count;
  return Array.from({ length: count }, (_, row) => ({
    top: top - row * apart,
    drop: row === count - 1 ? apart : apart * (row < BLADE.shutRows ? BLADE.shut : BLADE.open),
  }));
}
