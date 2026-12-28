import { arcPath, boxPath, mirroredAlong } from "./courtMarks";
import type { CourtMark, CourtSize, Spot } from "./courtMarks";

const FOOT = 0.3048;
export const BASKETBALL = {
  wide: 50 * FOOT, long: 84 * FOOT, line: 2 * 0.0254, hoopFromEnd: 5.25 * FOOT, boardFromEnd: 4 * FOOT, rimHigh: 10 * FOOT,
  lane: { wide: 12 * FOOT, long: 19 * FOOT }, circle: 6 * FOOT, threePoint: 19.75 * FOOT, underHoop: 4 * FOOT,
  laneMarks: [[7, 1], [11, 2 / 12], [14.17, 2 / 12], [17.33, 2 / 12]], laneMarkLong: 8 / 12 * FOOT,
} as const;
export type BasketballInks = Readonly<{ floor: string; lane: string; threePoint: string; circle: string; line: string }>;
export type BasketballPlan = Readonly<{ long?: number; inks: BasketballInks }>;

export const basketballSize = ({ long = BASKETBALL.long }: Pick<BasketballPlan, "long">): CourtSize => ({ long, wide: BASKETBALL.wide });

export function basketballMarks({ long = BASKETBALL.long, inks }: BasketballPlan): readonly CourtMark[] {
  const { wide, line, circle } = BASKETBALL;
  const end = endMarks(long / 2, inks);
  const [edge, side] = [(long - line) / 2, (wide - line) / 2];
  const ring = arcPath([0, 0], circle - line / 2, [0, 2 * Math.PI]);
  return [
    { kind: "area", ink: inks.floor, along: [-long / 2, long / 2], across: [-wide / 2, wide / 2] },
    ...end, ...end.map(mirroredAlong),
    { kind: "fill", ink: inks.circle, outline: ring }, { kind: "stroke", ink: inks.line, path: ring, wide: line },
    { kind: "stroke", ink: inks.line, path: [[0, -side], [0, side]], wide: line },
    { kind: "stroke", ink: inks.line, path: boxPath([-edge, edge], [-side, side]), wide: line },
  ];
}

function endMarks(edge: number, inks: BasketballInks): readonly CourtMark[] {
  const { line, hoopFromEnd, lane, circle, threePoint, underHoop, laneMarks, laneMarkLong } = BASKETBALL;
  const hoop: Spot = [edge - hoopFromEnd, 0];
  const free = edge - lane.long;
  const quarter = Math.PI / 2;
  const towardMiddle = [quarter, 3 * quarter] as const;
  const key: readonly Spot[] = [[edge, lane.wide / 2], ...arcPath([free, 0], circle, towardMiddle), [edge, -lane.wide / 2]];
  const three: readonly Spot[] = [[edge, threePoint], ...arcPath(hoop, threePoint, towardMiddle), [edge, -threePoint]];
  const stroke = (path: readonly Spot[], wide: number = line): CourtMark => ({ kind: "stroke", ink: inks.line, path, wide });
  return [
    { kind: "fill", ink: inks.threePoint, outline: three }, { kind: "fill", ink: inks.lane, outline: key },
    stroke(three), stroke(key), stroke([[free, -lane.wide / 2], [free, lane.wide / 2]]), stroke(arcPath(hoop, underHoop, towardMiddle)),
    ...laneMarks.flatMap(([from, long]) => [-1, 1].map((side) => {
      const along = edge - (from + long / 2) * FOOT;
      return stroke([[along, (side * lane.wide) / 2], [along, side * (lane.wide / 2 + laneMarkLong)]], long * FOOT);
    })),
  ];
}
