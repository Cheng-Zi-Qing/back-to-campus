import type { WallRow } from "./wallPlan";

type Rect = Readonly<{ left: number; right: number; bottom: number; top: number }>;
type PanelledWall = Readonly<{ length: number; bottom: number; top: number; levels: readonly number[]; rows: readonly WallRow[] }>;

const JOINT = 0.07;
const BESIDE_WINDOW = 0.14;

export function planPanelJoints({ length, bottom, top, levels, rows }: PanelledWall): Rect[] {
  const level = levels.filter((height) => height < top - JOINT).map((height) => ({ left: 0, right: length, bottom: height - JOINT / 2, top: height + JOINT / 2 }));
  const fullest = rows.reduce<WallRow["openings"]>((most, { openings }) => (openings.length > most.length ? openings : most), []);
  const upright = fullest.flatMap(({ left, right }) => [left - BESIDE_WINDOW - JOINT, right + BESIDE_WINDOW]).map((left) => ({ left, right: left + JOINT, bottom, top }));
  return [...level, ...upright.filter(({ left, right }) => left > 0 && right < length)];
}
