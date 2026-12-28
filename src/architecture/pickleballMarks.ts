import { boxPath } from "./courtMarks";
import type { CourtMark, CourtSize } from "./courtMarks";

const FOOT = 0.3048;
export const PICKLEBALL = { long: 44 * FOOT, wide: 20 * FOOT, kitchen: 7 * FOOT, line: 2 * 0.0254, net: { wide: 22 * FOOT, atPosts: 3 * FOOT, inMiddle: 34 / 12 * FOOT } } as const;
export type PickleballInks = Readonly<{ court: string; kitchen: string; line: string }>;
export type PickleballPlan = Readonly<{ inks: PickleballInks }>;

export const pickleballSize: CourtSize = { long: PICKLEBALL.long, wide: PICKLEBALL.wide };

export function pickleballMarks({ inks }: PickleballPlan): readonly CourtMark[] {
  const { long, wide, kitchen, line } = PICKLEBALL;
  const [edge, side] = [(long - line) / 2, (wide - line) / 2];
  const front = kitchen - line / 2;
  return [
    { kind: "area", ink: inks.court, along: [-long / 2, long / 2], across: [-wide / 2, wide / 2] },
    { kind: "area", ink: inks.kitchen, along: [-kitchen, kitchen], across: [-wide / 2, wide / 2] },
    { kind: "stroke", ink: inks.line, path: boxPath([-edge, edge], [-side, side]), wide: line },
    ...[-1, 1].flatMap((end): readonly CourtMark[] => [
      { kind: "stroke", ink: inks.line, path: [[end * front, -side], [end * front, side]], wide: line },
      { kind: "stroke", ink: inks.line, path: [[end * front, 0], [end * edge, 0]], wide: line },
    ]),
  ];
}
