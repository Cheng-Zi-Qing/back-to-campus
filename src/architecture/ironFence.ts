import { addBox } from "./facade";
import type { Kit } from "./facade";
import { facadeFrame } from "./parts";
import type { PlanPoint } from "./parts";

export type IronFence = Readonly<{ from: PlanPoint; to: PlanPoint; foot: number; high: number; postWide?: number }>;
const POST = { step: 2.4, wide: 0.1 } as const;
const PICKET = { step: 0.15, wide: 0.025, below: 0.12 } as const;
const RAILS = [0.25, -0.2] as const;

export function addIronFence(kit: Kit, { from, to, foot, high, postWide = POST.wide }: IronFence): void {
  const frame = facadeFrame(from, to);
  const top = foot + high;
  const evenly = (step: number): number[] => {
    const count = Math.max(1, Math.round(frame.width / step));
    return Array.from({ length: count + 1 }, (_, index) => (index * frame.width) / count);
  };
  for (const x of evenly(POST.step)) addBox(kit, frame, "bronze", { x, bottom: foot, top, width: postWide, back: -postWide / 2, front: postWide / 2 });
  for (const x of evenly(PICKET.step)) addBox(kit, frame, "bronze", { x, bottom: foot + PICKET.below, top: top - PICKET.below, width: PICKET.wide, back: -PICKET.wide / 2, front: PICKET.wide / 2 });
  for (const rail of RAILS) {
    const level = rail > 0 ? foot + rail : top + rail;
    addBox(kit, frame, "bronze", { x: frame.width / 2, bottom: level - 0.03, top: level + 0.03, width: frame.width, back: -0.03, front: 0.03 });
  }
}
