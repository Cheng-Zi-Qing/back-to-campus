import { ConeGeometry, Matrix4 } from "three";
import { addBox, frameOf } from "./facade";
import type { FacadeMaterial, Kit, Plot, Side } from "./facade";
import { boxBetween } from "./parts";
import type { PlanPoint } from "./parts";

export type SlabCrown = Readonly<{ center: PlanPoint; base: number; half: number; stone: FacadeMaterial; roof: FacadeMaterial }>;
const TIERS = [
  { half: 0.78, from: 0, to: 0.23, isGlazed: true }, { half: 0.92, from: 0.23, to: 0.44, isGlazed: false },
  { half: 0.6, from: 0.44, to: 0.63, isGlazed: true }, { half: 0.72, from: 0.63, to: 0.84, isGlazed: false },
] as const;
const ROOF_FROM = 0.84;
const SIDES: readonly Side[] = ["north", "east", "south", "west"];

export function plotAround({ x, z }: PlanPoint, half: number): Plot {
  return { x: [x - half, x + half], z: [z - half, z + half] };
}

export function addSlabCrown(kit: Kit, { center, base, half, stone, roof }: SlabCrown): void {
  for (const tier of TIERS) {
    const reach = tier.half * half;
    const [bottom, top] = [base + tier.from * half, base + tier.to * half];
    kit.add(stone, boxBetween([center.x - reach, bottom, center.z - reach], [center.x + reach, top, center.z + reach]));
    if (!tier.isGlazed) continue;
    for (const side of SIDES) addBox(kit, frameOf(plotAround(center, reach), side), "glass", { x: reach, bottom: bottom + 0.12, top: top - 0.04, width: reach * 1.15, back: 0, front: 0.03 });
  }
  const high = (1 - ROOF_FROM) * half;
  const radius = 0.74 * half * Math.SQRT2;
  kit.add(roof, new ConeGeometry(radius, high, 4).toNonIndexed(), new Matrix4().makeTranslation(center.x, base + ROOF_FROM * half + high / 2, center.z).multiply(new Matrix4().makeRotationY(Math.PI / 4)));
}
