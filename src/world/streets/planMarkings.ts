import { requirePresent } from "../../invariant";
import type { MapSummary } from "../mapPackage";
import { reachOf, touches } from "../rings";
import type { Reach, Ring } from "../rings";
import { lengthOf, stationsAlong, subdivide } from "./ribbon";

export type StreetLine = Pick<MapSummary["lines"][number], "kind" | "bridge" | "tunnel" | "width" | "points" | "lanes" | "lanesBackward" | "bikeLanes" | "oneway" | "crossing">;
export type PaintColor = "white" | "yellow" | "blue";
export type Stripe = Readonly<{ points: Ring; width: number; color: PaintColor }>;

const MARKED_KINDS: ReadonlySet<string> = new Set(["primary", "secondary", "tertiary", "primary_link", "secondary_link", "tertiary_link"]);
const CROSSED_KINDS: ReadonlySet<string> = new Set([...MARKED_KINDS, "residential", "unclassified", "service"]);
const LANE_LINE = 0.12;
const DOUBLE_GAP = 0.11;
const BIKE_LANE = 1.5;
const DASH = { painted: 3, cycle: 12 } as const;
const SAMPLE = 1;
const JUNCTION_CLEARANCE = 3;
const CROSSING_CLEARANCE = 2.6;
const TOUCH_MARGIN = 0.01;
const TURN_SINE = 0.42;
const ZEBRA = { bar: 0.6, cycle: 1.2, length: 3 } as const;
const CROSSING_LINE = { width: 0.3, apart: 2.7 } as const;
const KERB_GAP = 0.3;

type Spot = Readonly<{ x: number; z: number; clearance: number }>;
type Meeting = Readonly<{ x: number; z: number; walkX: number; walkZ: number; roadX: number; roadZ: number; halfSpan: number }>;

export function planMarkings(lines: readonly StreetLine[]): Stripe[] {
  const grounded = lines.filter(({ bridge, tunnel }) => !bridge && !tunnel);
  const roads = grounded.filter(({ kind }) => CROSSED_KINDS.has(kind));
  const reaches = roads.map((road) => ({ road, roadReach: reachOf(road.points, TOUCH_MARGIN) }));
  const crossings = grounded.filter(({ crossing }) => crossing !== null).flatMap((line) => joinedMeetings(reaches.flatMap(({ road, roadReach }) => meetingsOf(line, road, roadReach))).map((meeting) => ({ meeting, style: line.crossing })));
  const painted = crossings.filter(({ style }) => style !== "none");
  const keepClear = [...junctionsOf(roads.filter(({ kind }) => kind !== "service")), ...painted.map(({ meeting: { x, z } }) => ({ x, z, clearance: CROSSING_CLEARANCE }))];
  return [
    ...roads.filter(({ kind }) => MARKED_KINDS.has(kind)).flatMap((road) => laneStripes(road, keepClear)),
    ...painted.flatMap(({ meeting, style }) => (style === "zebra" ? zebraStripes(meeting) : crossingLines(meeting))),
  ];
}

export const planBridgeMarkings = (bridge: StreetLine): Stripe[] => (MARKED_KINDS.has(bridge.kind) ? laneStripes(bridge, []) : []);

function laneStripes(road: StreetLine, keepClear: readonly Spot[]): Stripe[] {
  const { oneway, width, bikeLanes = [] } = road;
  const lanes = road.lanes ?? (oneway ? 1 : 2);
  const [rightEdge, leftEdge] = [bikeLanes.includes("right") ? BIKE_LANE - width / 2 : -width / 2, bikeLanes.includes("left") ? width / 2 - BIKE_LANE : width / 2];
  const laneWidth = (leftEdge - rightEdge) / lanes;
  const borders = Array.from({ length: lanes - 1 }, (_, index) => ({ lanesOnRight: index + 1, offset: rightEdge + (index + 1) * laneWidth }));
  const runs = clearRuns(road.points, keepClear);
  const bikeLines = bikeLanes.flatMap((side) => solid(runs, { offset: side === "left" ? leftEdge : rightEdge, color: "white" }));
  const lanesForward = lanesAlong(road, lanes);
  const laneLines = borders.flatMap(({ lanesOnRight, offset }) => {
    if (oneway) return dashed(runs, offset);
    if (lanesOnRight === lanesForward) return [-DOUBLE_GAP, DOUBLE_GAP].flatMap((shift) => solid(runs, { offset: offset + shift, color: "yellow" }));
    const isBesideMiddleLane = lanesForward === undefined && Math.abs(lanesOnRight - lanes / 2) < 1;
    return isBesideMiddleLane ? solid(runs, { offset, color: "yellow" }) : dashed(runs, offset);
  });
  return [...laneLines, ...bikeLines];
}

function lanesAlong({ lanesBackward }: StreetLine, lanes: number): number | undefined {
  if (lanesBackward) return lanes - lanesBackward;
  return lanes % 2 === 0 ? lanes / 2 : undefined;
}

function solid(runs: readonly Ring[], { offset, color }: Readonly<{ offset: number; color: PaintColor }>): Stripe[] {
  return runs.map((run) => ({ points: shifted(run, offset), width: LANE_LINE, color }));
}

function dashed(runs: readonly Ring[], offset: number): Stripe[] {
  return runs.flatMap((run) =>
    Array.from({ length: Math.ceil(run.length / DASH.cycle) }, (_, index) => run.slice(index * DASH.cycle, index * DASH.cycle + DASH.painted + 1))
      .filter((points) => points.length > DASH.painted)
      .map((points): Stripe => ({ points: shifted(points, offset), width: LANE_LINE, color: "white" })),
  );
}

export const shifted = (points: Ring, offset: number): Ring => stationsAlong(points).map(({ x, z, sideX, sideZ }) => [x + sideX * offset, z + sideZ * offset]);

export function clearRuns(points: Ring, keepClear: readonly Spot[]): Ring[] {
  const reach = lengthOf(points);
  const [startX, startZ] = requirePresent(points[0], "street start");
  const nearby = keepClear.filter(({ x, z, clearance }) => Math.hypot(x - startX, z - startZ) < reach + clearance);
  const zones = nearby.map(({ x, z, clearance }) => ({ x, z, square: clearance > 0 ? clearance ** 2 : 0 }));
  const runs: Ring[number][][] = [[]];
  for (const spot of subdivide(points, SAMPLE)) {
    const isClear = !zones.some(({ x, z, square }) => (x - spot[0]) ** 2 + (z - spot[1]) ** 2 < square);
    if (isClear) requirePresent(runs.at(-1), "current run").push(spot);
    else if (requirePresent(runs.at(-1), "current run").length > 0) runs.push([]);
  }
  return runs.filter((run) => run.length > 1);
}

export function junctionsOf(roads: readonly StreetLine[]): Spot[] {
  const arms = new Map<string, { x: number; z: number; headings: { x: number; z: number; width: number }[] }>();
  for (const { points, width } of roads) {
    points.slice(1).forEach((to, index) => {
      const from = requirePresent(points[index], "street point");
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
      const heading = { x: (to[0] - from[0]) / length, z: (to[1] - from[1]) / length, width };
      for (const [x, z] of [from, to]) {
        const key = `${x},${z}`;
        const known = arms.get(key) ?? { x, z, headings: [] };
        known.headings.push(heading);
        arms.set(key, known);
      }
    });
  }
  return [...arms.values()]
    .filter(({ headings }) => headings.length > 2 && headings.some((a) => Math.abs(a.x * requirePresent(headings[0], "heading").z - a.z * requirePresent(headings[0], "heading").x) > TURN_SINE))
    .map(({ x, z, headings }) => ({ x, z, clearance: Math.max(...headings.map(({ width }) => width)) / 2 + JUNCTION_CLEARANCE }));
}

function meetingsOf(walk: StreetLine, road: StreetLine, roadReach: Reach): Meeting[] {
  if (!touches(reachOf(walk.points), roadReach)) return [];
  return walk.points.slice(1).flatMap((walkTo, walkIndex) => {
    const walkFrom = requirePresent(walk.points[walkIndex], "crossing point");
    if (!touches(reachOf([walkFrom, walkTo]), roadReach)) return [];
    return road.points.slice(1).flatMap((roadTo, roadIndex) => {
      const found = meet([walkFrom, walkTo], [requirePresent(road.points[roadIndex], "street point"), roadTo]);
      return found === undefined ? [] : [{ ...found, halfSpan: road.width / 2 / Math.max(TURN_SINE, found.sine) - KERB_GAP }];
    });
  });
}

function joinedMeetings(meetings: readonly Meeting[]): Meeting[] {
  return meetings.toSorted((one, other) => other.halfSpan - one.halfSpan).reduce<Meeting[]>((kept, next) => {
    const twin = kept.findIndex(({ x, z, halfSpan }) => Math.hypot(next.x - x, next.z - z) < halfSpan + next.halfSpan);
    const widest = kept[twin];
    return widest === undefined ? [...kept, next] : kept.with(twin, spanOver(widest, next));
  }, []);
}

function spanOver(widest: Meeting, other: Meeting): Meeting {
  const away = (other.x - widest.x) * widest.walkX + (other.z - widest.z) * widest.walkZ;
  const [from, to] = [Math.min(-widest.halfSpan, away - other.halfSpan), Math.max(widest.halfSpan, away + other.halfSpan)];
  const middle = (from + to) / 2;
  return { ...widest, x: widest.x + widest.walkX * middle, z: widest.z + widest.walkZ * middle, halfSpan: (to - from) / 2 };
}

type Segment = readonly [Ring[number], Ring[number]];

function meet([[ax, az], [bx, bz]]: Segment, [[cx, cz], [dx, dz]]: Segment): (Omit<Meeting, "halfSpan"> & Readonly<{ sine: number }>) | undefined {
  const [walkX, walkZ, roadX, roadZ] = [bx - ax, bz - az, dx - cx, dz - cz];
  const turn = walkX * roadZ - walkZ * roadX;
  const size = Math.hypot(walkX, walkZ) * Math.hypot(roadX, roadZ);
  if (size === 0 || Math.abs(turn) / size < TURN_SINE) return undefined;
  const alongWalk = ((cx - ax) * roadZ - (cz - az) * roadX) / turn;
  const alongRoad = ((cx - ax) * walkZ - (cz - az) * walkX) / turn;
  if (alongWalk < 0 || alongWalk >= 1 || alongRoad < 0 || alongRoad >= 1) return undefined;
  const [walkSize, roadSize] = [Math.hypot(walkX, walkZ), Math.hypot(roadX, roadZ)];
  return { x: ax + walkX * alongWalk, z: az + walkZ * alongWalk, walkX: walkX / walkSize, walkZ: walkZ / walkSize, roadX: roadX / roadSize, roadZ: roadZ / roadSize, sine: Math.abs(turn) / size };
}

function zebraStripes({ x, z, walkX, walkZ, roadX, roadZ, halfSpan }: Meeting): Stripe[] {
  const count = Math.floor((halfSpan * 2 + ZEBRA.cycle - ZEBRA.bar) / ZEBRA.cycle);
  return Array.from({ length: count }, (_, index) => {
    const across = (index - (count - 1) / 2) * ZEBRA.cycle;
    const [centerX, centerZ] = [x + walkX * across, z + walkZ * across];
    const half = ZEBRA.length / 2;
    return { points: [[centerX - roadX * half, centerZ - roadZ * half], [centerX + roadX * half, centerZ + roadZ * half]], width: ZEBRA.bar, color: "white" };
  });
}

function crossingLines({ x, z, walkX, walkZ, halfSpan }: Meeting): Stripe[] {
  return [-1, 1].map((side) => {
    const [centerX, centerZ] = [x - walkZ * side * (CROSSING_LINE.apart / 2), z + walkX * side * (CROSSING_LINE.apart / 2)];
    return { points: [[centerX - walkX * halfSpan, centerZ - walkZ * halfSpan], [centerX + walkX * halfSpan, centerZ + walkZ * halfSpan]], width: CROSSING_LINE.width, color: "white" };
  });
}
