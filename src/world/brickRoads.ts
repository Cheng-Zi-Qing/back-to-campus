import type { Area, MapSummary } from "./mapPackage";
import { nearestOnSegment } from "./segments";

type Road = Pick<MapSummary["lines"][number], "kind" | "surface" | "bridge" | "tunnel" | "width" | "points">;
export type BrickPlan = Readonly<{ columns: number; rows: number; cellMeters: number; bytes: Uint8Array<ArrayBuffer> }>;

const BRICK_SURFACES: ReadonlySet<string> = new Set(["bricks", "brick", "paving_stones", "sett"]);
const DRIVEN_KINDS: ReadonlySet<string> = new Set(["primary", "secondary", "tertiary", "residential", "unclassified", "service"]);
const LARGEST_SIDE = 4096;
const [EDGE, STEPS_PER_METER, BYTE] = [128, 32, 255];
const REACH = EDGE / STEPS_PER_METER;

export const isBrickRoad = ({ kind, surface, bridge, tunnel }: Road): boolean => DRIVEN_KINDS.has(kind) && BRICK_SURFACES.has(surface ?? "") && !bridge && !tunnel;

export function planBrickRoads(lines: readonly Road[], area: Area): BrickPlan {
  const [width, depth] = [area.east - area.west, area.south - area.north];
  const cellMeters = Math.max(1, Math.ceil(Math.max(width, depth) / LARGEST_SIDE));
  const [columns, rows] = [Math.ceil(width / cellMeters), Math.ceil(depth / cellMeters)];
  const bytes = new Uint8Array(columns * rows);
  const segments = lines.filter(isBrickRoad).flatMap(({ points, width: across }) => points.slice(1).map((to, index) => ({ from: points[index] ?? to, to, half: across / 2 })));
  for (const { from, to, half } of segments) {
    const cellsAlong = (ends: readonly [number, number], origin: number, count: number): readonly [number, number] => [
      Math.max(0, Math.floor((Math.min(...ends) - half - REACH - origin) / cellMeters)),
      Math.min(count - 1, Math.floor((Math.max(...ends) + half + REACH - origin) / cellMeters)),
    ];
    const [firstColumn, lastColumn] = cellsAlong([from[0], to[0]], area.west, columns);
    const [firstRow, lastRow] = cellsAlong([from[1], to[1]], area.north, rows);
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const { distance } = nearestOnSegment(from, to, [area.west + (column + 0.5) * cellMeters, area.north + (row + 0.5) * cellMeters]);
        const cell = row * columns + column;
        bytes[cell] = Math.max(bytes[cell] ?? 0, Math.min(BYTE, Math.max(0, Math.round(EDGE + (half - distance) * STEPS_PER_METER))));
      }
    }
  }
  return { columns, rows, cellMeters, bytes };
}

export function brickEdgeAt({ columns, cellMeters, bytes }: BrickPlan, area: Area, [x, z]: readonly [number, number]): number {
  const cell = Math.floor((z - area.north) / cellMeters) * columns + Math.floor((x - area.west) / cellMeters);
  return ((bytes[cell] ?? 0) - EDGE) / STEPS_PER_METER;
}

export const BRICK_ROAD_GLSL = /* glsl */ `
  const vec2 BRICK_METERS = vec2(0.1, 0.21);
  const float BRICK_JOINT = 0.006;
  const vec3 BRICK_ROAD = vec3(0.31, 0.227, 0.182);
  const vec3 BURNT_BRICK = vec3(0.64, 0.65, 0.68);
  const vec3 RED_BRICK = vec3(1.16, 0.98, 0.93);

  vec2 brickSpot(vec2 spot) {
    vec2 along = laidSpot(spot) / vec2(1.0, laying.w) / BRICK_METERS;
    return along + vec2(0.0, 0.5 * mod(floor(along.x), 2.0));
  }

  float brickEdge(vec2 spot) {
    vec2 fromMiddle = (0.5 - abs(fract(brickSpot(spot)) - 0.5)) * BRICK_METERS;
    return min(fromMiddle.x, fromMiddle.y);
  }

  float brickSharpness(float pixel) {
    return 1.0 - smoothstep(0.25, 0.8, pixel / BRICK_METERS.x);
  }

  float brickDice(vec2 spot, float isSharp) {
    return mix(0.5, spotHash(floor(brickSpot(spot))), isSharp);
  }

  float brickWear(vec2 spot, float isSharp) {
    float worn = spotNoise(spot / 2.3) * 0.6 + spotNoise(spot / 0.7 + 5.0) * 0.4;
    float joint = mix(0.93, mix(0.5, 1.0, smoothstep(BRICK_JOINT * 0.5, BRICK_JOINT * 1.5, brickEdge(spot))), isSharp);
    return mix(0.88, 1.1, worn) * joint;
  }

  vec3 brickRoad(vec2 spot, float pixel) {
    float isSharp = brickSharpness(pixel);
    return BRICK_ROAD * mix(BURNT_BRICK, RED_BRICK, smoothstep(0.1, 0.6, brickDice(spot, isSharp))) * brickWear(spot, isSharp);
  }

  vec3 patternedBricks(vec3 tone, vec2 spot, float pixel) {
    float isSharp = brickSharpness(pixel);
    return tone * mix(0.84, 1.16, brickDice(spot, isSharp)) * brickWear(spot, isSharp);
  }

  float brickHeight(vec2 spot, float pixel) {
    return -0.005 * (1.0 - smoothstep(BRICK_JOINT * 0.5, BRICK_JOINT * 2.0, brickEdge(spot))) * (1.0 - smoothstep(0.01, 0.04, pixel));
  }
`;
