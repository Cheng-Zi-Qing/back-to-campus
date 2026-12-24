import { ExtrudeGeometry, IcosahedronGeometry, Matrix4, Shape } from "three";
import { addDomedTurret, octagonAt } from "./collegiateGothic";
import type { Turret } from "./collegiateGothic";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type ButtressStage = Readonly<{ top: number; out: number }>;
export type GabledButtress = Readonly<{ x: number; width: number; foot: number; stages: readonly ButtressStage[]; gable: number; stone: FacadeMaterial }>;
const EDGE = 0.1;
const SHOULDER = 0.75;

export function addGabledButtress(kit: Kit, frame: FacadeFrame, { x, width, foot, stages, gable, stone }: GabledButtress): void {
  stages.forEach(({ top, out }, index) => {
    const bottom = stages[index - 1]?.top ?? foot;
    addBox(kit, frame, stone, { x, bottom, top, width, back: -0.2, front: out });
    addBox(kit, frame, stone, { x, bottom: top - 0.16, top, width: width + 2 * EDGE, back: -0.2, front: out + EDGE });
    addNiche(kit, frame, { x, width, bottom: Math.max(bottom, top - 3.2), top: top - 0.5, out, stone });
    const isLast = index === stages.length - 1;
    addGablet(kit, frame, { x, half: width / 2 + EDGE, base: top, high: isLast ? gable : SHOULDER, from: isLast ? -0.2 : (stages[index + 1]?.out ?? 0) - 0.05, to: out + EDGE, stone });
  });
}

type Gablet = Readonly<{ x: number; half: number; base: number; high: number; from: number; to: number; stone: FacadeMaterial }>;

function addGablet(kit: Kit, frame: FacadeFrame, { x, half, base, high, from, to, stone }: Gablet): void {
  const outline = new Shape().moveTo(-half, 0).lineTo(half, 0).lineTo(0, high).lineTo(-half, 0);
  kit.add(stone, new ExtrudeGeometry(outline, { depth: to - from, bevelEnabled: false }), placedIn(frame, x, base, from));
}

function addNiche(kit: Kit, frame: FacadeFrame, { x, width, bottom, top, out, stone }: Readonly<{ x: number; width: number; bottom: number; top: number; out: number; stone: FacadeMaterial }>): void {
  const [half, high] = [width / 2, top - bottom];
  if (high < 1) return;
  const face = new Shape().moveTo(-half, 0).lineTo(half, 0).lineTo(half, high).lineTo(-half, high).lineTo(-half, 0);
  face.holes.push(pointedHole({ x: 0, half: half * 0.56, bottom: 0.15, top: high - 0.12 }));
  kit.add(stone, new ExtrudeGeometry(face, { depth: 0.09, bevelEnabled: false }), placedIn(frame, x, bottom, out));
}

const pointedHole = ({ x, half, bottom, top }: Readonly<{ x: number; half: number; bottom: number; top: number }>): Shape => {
  const springing = top - Math.min(half * 1.4, (top - bottom) * 0.6);
  return new Shape().moveTo(x - half, bottom).lineTo(x + half, bottom).lineTo(x + half, springing).quadraticCurveTo(x + half * 0.8, top - half * 0.4, x, top).quadraticCurveTo(x - half * 0.8, top - half * 0.4, x - half, springing).lineTo(x - half, bottom);
};

export type TraceryBand = Readonly<{ left: number; right: number; bottom: number; top: number; bay: number; stone: FacadeMaterial }>;

export function addTraceryBand(kit: Kit, frame: FacadeFrame, { left, right, bottom, top, bay, stone }: TraceryBand): void {
  const [length, high] = [right - left, top - bottom];
  const count = Math.max(1, Math.round(length / bay));
  const pitch = length / count;
  const face = new Shape().moveTo(0, 0).lineTo(length, 0).lineTo(length, high).lineTo(0, high).lineTo(0, 0);
  face.holes.push(...Array.from({ length: count }, (_, index) => pointedHole({ x: (index + 0.5) * pitch, half: pitch * 0.34, bottom: high * 0.12, top: high * 0.86 })));
  kit.add(stone, new ExtrudeGeometry(face, { depth: 0.16, bevelEnabled: false }), placedIn(frame, left, bottom, 0));
}

const CROCKET_RINGS = [{ level: 0.1, reach: 1.14, size: 0.17 }, { level: 0.3, reach: 1.06, size: 0.15 }, { level: 0.48, reach: 0.78, size: 0.12 }] as const;

export function addCrocketedTurret(kit: Kit, turret: Omit<Turret, "trim" | "cap">): void {
  const { center, radius, crown, tip, stone } = turret;
  addDomedTurret(kit, { ...turret, trim: stone, cap: stone });
  for (const { level, reach, size } of CROCKET_RINGS) {
    for (const { x, z } of octagonAt(center, radius * reach)) kit.add(stone, new IcosahedronGeometry(size * radius, 0), new Matrix4().makeTranslation(x, crown + level * (tip - crown), z));
  }
}
