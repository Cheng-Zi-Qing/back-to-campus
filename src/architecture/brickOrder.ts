import { CylinderGeometry, Matrix4 } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type BrickPilaster = Readonly<{ x: number; width: number; foot: number; shaft: number; neck: number; top: number; out: number; brick: FacadeMaterial; stone: FacadeMaterial }>;

const BASE_LAYERS = [{ from: 0, to: 0.45, out: 0.16 }, { from: 0.45, to: 0.62, out: 0.2 }, { from: 0.62, to: 1, out: 0.09 }] as const;
const CAPITAL_LAYERS = [{ from: 0, to: 0.12, out: 0.1 }, { from: 0.12, to: 0.55, out: 0.06 }, { from: 0.55, to: 0.7, out: 0.12 }, { from: 0.7, to: 0.85, out: 0.19 }, { from: 0.85, to: 1, out: 0.26 }] as const;

export function addBrickPilaster(kit: Kit, frame: FacadeFrame, { x, width, foot, shaft, neck, top, out, brick, stone }: BrickPilaster): void {
  addBox(kit, frame, brick, { x, bottom: shaft, top: neck, width, back: 0, front: out });
  const addLayers = (layers: readonly Readonly<{ from: number; to: number; out: number }>[], [bottom, high]: readonly [number, number]): void => {
    for (const layer of layers) addBox(kit, frame, stone, { x, bottom: bottom + layer.from * high, top: bottom + layer.to * high, width: width + 2 * layer.out, back: 0, front: out + layer.out });
  };
  addLayers(BASE_LAYERS, [foot, shaft - foot]);
  addLayers(CAPITAL_LAYERS, [neck, top - neck]);
}

export type DeepCornice = Readonly<{ left: number; right: number; bottom: number; top: number; reach: number; back: number; stone: FacadeMaterial; coping: FacadeMaterial }>;
const CORNICE_LAYERS = [{ from: 0, to: 0.2, share: 0.3 }, { from: 0.2, to: 0.62, share: 0.86 }, { from: 0.62, to: 0.86, share: 0.95 }] as const;

export function addDeepCornice(kit: Kit, frame: FacadeFrame, { left, right, bottom, top, reach, back, stone, coping }: DeepCornice): void {
  const [x, width, high] = [(left + right) / 2, right - left, top - bottom];
  for (const { from, to, share } of CORNICE_LAYERS) addBox(kit, frame, stone, { x, bottom: bottom + from * high, top: bottom + to * high, width: width - 2 * (1 - share) * reach, back, front: share * reach });
  addBox(kit, frame, coping, { x, bottom: bottom + 0.86 * high, top, width, back, front: reach });
}

export type StoneDoorcase = Readonly<{ x: number; floor: number; opening: Readonly<{ width: number; height: number }>; architrave: number; shelf: number; out: number; stone: FacadeMaterial }>;
const ROSETTE = { radius: 0.075, deep: 0.05, gap: 0.62 } as const;

export function addStoneDoorcase(kit: Kit, frame: FacadeFrame, { x, floor, opening, architrave, shelf, out, stone }: StoneDoorcase): void {
  const [half, head] = [opening.width / 2, floor + opening.height];
  for (const side of [-1, 1]) {
    addBox(kit, frame, stone, { x: x + side * (half + architrave / 2), bottom: floor, top: shelf, width: architrave, back: 0, front: out });
    addBox(kit, frame, stone, { x: x + side * (half + architrave / 2 + 0.06), bottom: floor, top: floor + 0.4, width: architrave + 0.12, back: 0, front: out + 0.06 });
    addConsole(kit, frame, { x: x + side * (half + architrave + 0.11), top: shelf - 0.15, out, stone });
  }
  addBox(kit, frame, stone, { x, bottom: head, top: shelf, width: opening.width, back: 0, front: out });
  addBox(kit, frame, stone, { x, bottom: shelf - 0.15, top: shelf, width: opening.width + 2 * architrave + 0.6, back: 0, front: out + 0.42 });
  addBox(kit, frame, stone, { x, bottom: shelf - 0.32, top: shelf - 0.15, width: opening.width + 2 * architrave, back: 0, front: out + 0.2 });
  for (const spot of rosetteSpots({ half: half + architrave / 2, floor: floor + 0.7, top: head + architrave / 2 })) addRosette(kit, frame, { x: x + spot.x, y: spot.y, out, stone });
}

export function rosetteSpots({ half, floor, top }: Readonly<{ half: number; floor: number; top: number }>): readonly Readonly<{ x: number; y: number }>[] {
  const [up, across] = [Math.round((top - floor) / ROSETTE.gap), Math.round((2 * half) / ROSETTE.gap)];
  const sides = Array.from({ length: up }, (_, index) => floor + ((top - floor) * index) / up).flatMap((y) => [{ x: -half, y }, { x: half, y }]);
  return [...sides, ...Array.from({ length: across + 1 }, (_, index) => ({ x: -half + (2 * half * index) / across, y: top }))];
}

function addRosette(kit: Kit, frame: FacadeFrame, { x, y, out, stone }: Readonly<{ x: number; y: number; out: number; stone: FacadeMaterial }>): void {
  kit.add(stone, new CylinderGeometry(ROSETTE.radius * 0.7, ROSETTE.radius, ROSETTE.deep, 12), placedIn(frame, x, y, out + ROSETTE.deep / 2).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
}

const CONSOLE = { width: 0.22, high: 0.95, big: 0.17, small: 0.11 } as const;

function addConsole(kit: Kit, frame: FacadeFrame, { x, top, out, stone }: Readonly<{ x: number; top: number; out: number; stone: FacadeMaterial }>): void {
  const { width, high, big, small } = CONSOLE;
  const roll = (radius: number, y: number, front: number): void =>
    kit.add(stone, new CylinderGeometry(radius, radius, width, 18), placedIn(frame, x, y, front).multiply(new Matrix4().makeRotationZ(Math.PI / 2)));
  roll(big, top - big, out + 0.16);
  roll(small, top - high, out + 0.04);
  addBox(kit, frame, stone, { x, bottom: top - high, top: top - big, width: width * 0.8, back: 0, front: out + 0.12 });
}
