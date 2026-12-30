import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame, Opening } from "./parts";

export type DoorGlazing = Readonly<{ from: number; to: number; lights: readonly [columns: number, rows: number]; margin?: number }>;
export type HouseDoor = Readonly<{ opening: Opening; leaf: FacadeMaterial; frame: FacadeMaterial; leaves?: 1 | 2; glazing?: DoorGlazing; sidelight?: number; transom?: number; knob?: FacadeMaterial }>;

const JAMB = 0.07;
const FRAME = { back: -0.14, front: -0.02 } as const;
const LEAF = { back: -0.13, front: -0.08, gap: 0.01, margin: 0.14 } as const;
const PANE = { back: LEAF.front, front: LEAF.front + 0.02, bar: 0.02, barFront: LEAF.front + 0.036 } as const;
const KNOB = { high: 1, size: 0.07, aside: 0.08, out: 0.06 } as const;
type Field = Readonly<{ left: number; right: number; bottom: number; top: number }>;

function addPanes(kit: Kit, wall: FacadeFrame, { left, right, bottom, top, lights: [columns, rows], bar }: Field & Readonly<{ lights: readonly [number, number]; bar: FacadeMaterial }>): void {
  const x = (left + right) / 2;
  addBox(kit, wall, "glass", { x, width: right - left, bottom, top, back: PANE.back, front: PANE.front });
  for (let column = 1; column < columns; column++) addBox(kit, wall, bar, { x: left + ((right - left) * column) / columns, width: PANE.bar, bottom, top, back: PANE.front, front: PANE.barFront });
  for (let row = 1; row < rows; row++) {
    const level = bottom + ((top - bottom) * row) / rows;
    addBox(kit, wall, bar, { x, width: right - left, bottom: level - PANE.bar / 2, top: level + PANE.bar / 2, back: PANE.front, front: PANE.barFront - 0.004 });
  }
}

export function addHouseDoor(kit: Kit, wall: FacadeFrame, { opening: { x, bottom, width, height }, leaf, frame, leaves = 1, glazing, sidelight = 0, transom = 0, knob }: HouseDoor): void {
  const [left, right, top] = [x - width / 2, x + width / 2, bottom + height];
  const upright = (at: number): void => addBox(kit, wall, frame, { x: at, width: JAMB, bottom, top, ...FRAME });
  for (const side of [-1, 1]) upright(x + side * (width - JAMB) / 2);
  if (sidelight > 0) for (const side of [-1, 1]) upright(x + side * (width / 2 - sidelight - JAMB / 2));
  addBox(kit, wall, frame, { x, width: width - 2 * JAMB, bottom: top - JAMB, top, ...FRAME });
  const door: Field = { left: left + JAMB + sidelight, right: right - JAMB - sidelight, bottom, top: top - JAMB - transom };
  if (transom > 0) {
    addBox(kit, wall, frame, { x, width: door.right - door.left, bottom: door.top, top: door.top + JAMB, ...FRAME });
    addPanes(kit, wall, { ...door, bottom: door.top + JAMB, top: top - JAMB, lights: [1, 1], bar: frame });
  }
  if (sidelight > 0) for (const [from, to] of [[left + JAMB, door.left - JAMB], [door.right + JAMB, right - JAMB]] as const) {
    addPanes(kit, wall, { left: from, right: to, bottom: bottom + height * 0.3, top: top - JAMB, lights: [1, 4], bar: frame });
    addBox(kit, wall, frame, { x: (from + to) / 2, width: to - from, bottom, top: bottom + height * 0.3, back: LEAF.back, front: LEAF.front });
  }
  const wide = (door.right - door.left) / leaves;
  for (let index = 0; index < leaves; index++) {
    const start = door.left + index * wide;
    addBox(kit, wall, leaf, { x: start + wide / 2, width: wide - LEAF.gap, bottom, top: door.top, back: LEAF.back, front: LEAF.front });
    if (glazing !== undefined) {
      const { from, to, lights, margin = LEAF.margin } = glazing;
      const high = door.top - bottom;
      addPanes(kit, wall, { left: start + margin, right: start + wide - margin, bottom: bottom + high * from, top: bottom + high * to, lights, bar: leaf });
    }
    const hinge = index === 0 ? 1 : -1;
    if (knob !== undefined) addBox(kit, wall, knob, { x: start + wide / 2 + hinge * (wide / 2 - KNOB.aside), width: KNOB.size, bottom: bottom + KNOB.high, top: bottom + KNOB.high + KNOB.size, back: LEAF.front, front: LEAF.front + KNOB.out });
  }
}
