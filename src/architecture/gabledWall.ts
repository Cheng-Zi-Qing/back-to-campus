import { Path, Shape, ShapeGeometry, Vector2 } from "three";
import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { InvariantError, requirePresent } from "../invariant";
import { quadsGeometry } from "./parts";
import type { Opening } from "./parts";

type Spot = readonly [x: number, y: number];
export type RoundOpening = Readonly<{ x: number; y: number; radius: number }>;
export type GabledWall = Readonly<{ profile: readonly Spot[]; foot: number; reveal: number; openings?: readonly Opening[]; rounds?: readonly RoundOpening[]; outlines?: readonly (readonly Spot[])[] }>;

const ROUND_SIDES = 28;
const SLACK = 0.001;

export function profileHeight(profile: readonly Spot[], x: number): number {
  const index = profile.findIndex(([end], place) => place > 0 && x <= end + SLACK);
  const [[fromX, fromY], [toX, toY]] = [requirePresent(profile[index - 1], "profile start"), requirePresent(profile[index], "profile end")];
  return toX === fromX ? Math.min(fromY, toY) : fromY + ((toY - fromY) * (x - fromX)) / (toX - fromX);
}

const cornersOf = ({ x, bottom, width, height }: Opening): readonly Spot[] => [[x - width / 2, bottom], [x + width / 2, bottom], [x + width / 2, bottom + height], [x - width / 2, bottom + height]];

const roundCorners = ({ x, y, radius }: RoundOpening): readonly Spot[] =>
  Array.from({ length: ROUND_SIDES }, (_, side) => (side / ROUND_SIDES) * Math.PI * 2).map((turn) => [x + Math.cos(turn) * radius, y + Math.sin(turn) * radius]);

const pointsOf = (corners: readonly Spot[]): Vector2[] => corners.map(([x, y]) => new Vector2(x, y));

function requireBelowSlope(profile: readonly Spot[], hole: readonly Spot[]): void {
  const [start, end] = [requirePresent(profile[0], "first corner")[0], requirePresent(profile.at(-1), "last corner")[0]];
  const outside = hole.find(([x, y]) => x < start - SLACK || x > end + SLACK || y > profileHeight(profile, x) + SLACK);
  if (outside !== undefined) throw new InvariantError(`Opening corner ${outside[0].toFixed(2)}, ${outside[1].toFixed(2)} lies past the slope or the end of its wall`);
}

export function gabledWallGeometry({ profile, foot, reveal, openings = [], rounds = [], outlines = [] }: GabledWall): BufferGeometry {
  const holes = [...openings.map(cornersOf), ...rounds.map(roundCorners), ...outlines];
  for (const hole of holes) requireBelowSlope(profile, hole);
  const [first, last] = [requirePresent(profile[0], "first corner"), requirePresent(profile.at(-1), "last corner")];
  const shape = new Shape(pointsOf([[first[0], foot], [last[0], foot], ...profile.toReversed()]));
  for (const hole of holes) shape.holes.push(new Path(pointsOf(hole)));
  const face = new ShapeGeometry(shape).toNonIndexed().deleteAttribute("uv");
  const sides = holes.flatMap((hole) => hole.map((from, index) => {
    const to = requirePresent(hole[(index + 1) % hole.length], "next corner");
    return [[to[0], to[1], 0], [from[0], from[1], 0], [from[0], from[1], -reveal], [to[0], to[1], -reveal]] as const;
  }));
  return sides.length === 0 ? face : requirePresent(mergeGeometries([face, quadsGeometry(sides)]), "gabled wall");
}
