import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import type { Outline } from "../../../src/architecture/curvedBands";
import type { Kit } from "../../../src/architecture/facade";
import { sweepGeometry } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

export const outlineOf = (points: Ring): PlanPoint[] => points.map(([x, z]) => ({ x, z }));
export const ringOf = (outline: Outline): Ring => outline.map(({ x, z }) => [x, z] as const);

export type GlassDrum = Readonly<{ outline: Outline; foot: number; floor: number }>;
const DRUM = { base: 0.9, glassTop: 2.6, top: 3.1 } as const;

export function addGlassDrum(kit: Kit, { outline, foot, floor }: GlassDrum): void {
  const [base, glassTop, top] = [floor + DRUM.base, floor + DRUM.glassTop, floor + DRUM.top];
  addWall(kit, { path: outline, closed: true, bottom: foot, top: base, material: "concrete" });
  addWall(kit, { path: outline, closed: true, bottom: base, top: glassTop, material: "glassBlock" });
  kit.add("bronze", sweepGeometry({ path: outline, closed: true, profile: [{ out: 0, y: glassTop }, { out: 0.12, y: glassTop }, { out: 0.12, y: glassTop + 0.22 }] }));
  kit.add("paleMetal", sweepGeometry({ path: outline, closed: true, profile: [{ out: 0.12, y: glassTop + 0.22 }, { out: 0.18, y: glassTop + 0.22 }, { out: 0.18, y: top }, { out: 0, y: top }] }));
  addPlane(kit, { outline, height: top, material: "paleMetal", facing: "up" });
}
