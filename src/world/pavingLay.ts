import type { Area, MapSummary } from "./mapPackage";
import { isBrickRoad } from "./brickRoads";
import { distanceFrom } from "./segments";

type Walk = Pick<MapSummary["lines"][number], "kind" | "surface" | "bridge" | "tunnel" | "width" | "points">;
export type PavingLay = Readonly<{ columns: number; rows: number; cellMeters: number; bytes: Uint8Array<ArrayBuffer> }>;
export type Lay = Readonly<{ angle: number; slab: number; phase: number }>;

export const SLAB_METERS = 1.8;
const WIDEST_SLAB = 4;
const LARGEST_SIDE = 4096;
const BESIDE = 8;
const NEIGHBOR_METERS = 12;
const DEGREE = Math.PI / 180;
const SAME_DIRECTION = 2 * DEGREE;
const BENDS_LITTLE = 5 * DEGREE;
const MOST_SLIP_METERS = 0.9;
const AROUND = [-1, 0, 1].flatMap((right) => [-1, 0, 1].map((down) => [right, down] as const));
const LAID_KINDS: ReadonlySet<string> = new Set(["footway", "path", "cycleway", "pedestrian"]);
const [BYTE, WORD, CHANNELS] = [255, 65535, 4];
const PLAIN: Lay = { angle: 0, slab: SLAB_METERS, phase: 0 };

export const isLaidWalk = ({ kind, bridge, tunnel }: Walk): boolean => LAID_KINDS.has(kind) && !bridge && !tunnel;

export function planPavingLay(lines: readonly Walk[], area: Area): PavingLay {
  const [width, depth] = [area.east - area.west, area.south - area.north];
  const cellMeters = Math.max(1, Math.ceil(Math.max(width, depth) / LARGEST_SIDE));
  const [columns, rows] = [Math.ceil(width / cellMeters), Math.ceil(depth / cellMeters)];
  const bytes = new Uint8Array(columns * rows * CHANNELS);
  const nearest = new Float32Array(columns * rows).fill(Infinity);
  const words = new Uint32Array(bytes.buffer).fill(asWord(PLAIN));
  const segments = [...withSharedLays(lines.filter(isLaidWalk).flatMap(segmentsOf)), ...lines.filter(isBrickRoad).flatMap(segmentsOf)];
  for (const { from, to, walkWidth, lay } of segments) {
    const code = asWord(lay);
    const distanceTo = distanceFrom(from, to);
    const reach = walkWidth / 2 + BESIDE;
    const [firstColumn, lastColumn] = cellsBetween([from[0], to[0]], { origin: area.west, reach, cellMeters, count: columns });
    const [firstRow, lastRow] = cellsBetween([from[1], to[1]], { origin: area.north, reach, cellMeters, count: rows });
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const cell = row * columns + column;
        const beyond = distanceTo(area.west + (column + 0.5) * cellMeters, area.north + (row + 0.5) * cellMeters) - walkWidth / 2;
        if (beyond > BESIDE || beyond >= (nearest[cell] ?? 0)) continue;
        nearest[cell] = beyond;
        words[cell] = code;
      }
    }
  }
  return { columns, rows, cellMeters, bytes };
}

type Segment = Readonly<{ from: Walk["points"][number]; to: Walk["points"][number]; walkWidth: number; lay: Lay }>;

const segmentsOf = ({ points, width }: Walk): Segment[] =>
  points.slice(1).flatMap((to, index) => {
    const from = points[index] ?? to;
    return from[0] === to[0] && from[1] === to[1] ? [] : [{ from, to, walkWidth: width, lay: layOf(from, to, width) }];
  });

const lengthOf = ({ from, to }: Segment): number => Math.hypot(to[0] - from[0], to[1] - from[1]);

function offSquare(one: number, other: number): number {
  const quarter = Math.PI / 2;
  const turned = (((one - other) % quarter) + quarter) % quarter;
  return Math.min(turned, quarter - turned);
}

function canShare(segment: Segment, { angle }: Lay): boolean {
  const bend = offSquare(segment.lay.angle, angle);
  return bend <= SAME_DIRECTION || (bend <= BENDS_LITTLE && lengthOf(segment) * Math.sin(bend) <= MOST_SLIP_METERS);
}

function placesAlong(segment: Segment): readonly (readonly [number, number])[] {
  const { from, to } = segment;
  const steps = Math.ceil(lengthOf(segment) / NEIGHBOR_METERS);
  const places = Array.from({ length: steps + 1 }, (_, step) => [from[0] + ((to[0] - from[0]) * step) / steps, from[1] + ((to[1] - from[1]) * step) / steps]);
  return [...new Map(places.map(([x = 0, z = 0]) => [Math.floor(x / NEIGHBOR_METERS), Math.floor(z / NEIGHBOR_METERS)] as const).map((place) => [place.join(), place])).values()];
}

function neighborhoodOf(segments: readonly Segment[]): (segment: Segment) => readonly Segment[] {
  const blocks = new Map<string, Segment[]>();
  for (const segment of segments) {
    for (const place of placesAlong(segment)) {
      const block = blocks.get(place.join()) ?? [];
      block.push(segment);
      blocks.set(place.join(), block);
    }
  }
  return (segment) => placesAlong(segment).flatMap(([column, row]) => AROUND.flatMap(([right, down]) => blocks.get(`${column + right},${row + down}`) ?? []));
}

function withSharedLays(segments: readonly Segment[]): Segment[] {
  const neighborsOf = neighborhoodOf(segments);
  const shared = new Map<Segment, Lay>();
  for (const leader of segments.toSorted((one, other) => lengthOf(other) - lengthOf(one))) {
    if (shared.has(leader)) continue;
    shared.set(leader, leader.lay);
    const family = [leader];
    for (const member of family) {
      for (const next of neighborsOf(member)) {
        if (shared.has(next) || !canShare(next, leader.lay)) continue;
        shared.set(next, leader.lay);
        family.push(next);
      }
    }
  }
  return segments.map((segment) => ({ ...segment, lay: shared.get(segment) ?? segment.lay }));
}

type Span = Readonly<{ origin: number; reach: number; cellMeters: number; count: number }>;

function cellsBetween(ends: readonly [number, number], { origin, reach, cellMeters, count }: Span): readonly [number, number] {
  const cellAt = (place: number): number => Math.min(count - 1, Math.max(0, Math.floor((place - origin) / cellMeters)));
  return [cellAt(Math.min(...ends) - reach), cellAt(Math.max(...ends) + reach)];
}

function layOf([fromX, fromZ]: Walk["points"][number], [toX, toZ]: Walk["points"][number], width: number): Lay {
  const turn = Math.atan2(toZ - fromZ, toX - fromX);
  const angle = (Math.round((((turn + Math.PI) % Math.PI) / Math.PI) * WORD) / WORD) * Math.PI;
  const slab = Math.max(1, Math.round((width / Math.max(1, Math.round(width / SLAB_METERS)) / WIDEST_SLAB) * BYTE)) * (WIDEST_SLAB / BYTE);
  const lateral = fromZ * Math.cos(angle) - fromX * Math.sin(angle);
  const edge = width / 2 - lateral;
  return { angle, slab, phase: edge - Math.floor(edge / slab) * slab };
}

function encodeLay({ angle, slab, phase }: Lay): readonly [number, number, number, number] {
  const word = Math.round((angle / Math.PI) * WORD);
  return [word >> 8, word & BYTE, Math.round((phase / slab) * BYTE), Math.round((slab / WIDEST_SLAB) * BYTE)];
}

const asWord = (lay: Lay): number => new Uint32Array(Uint8Array.from(encodeLay(lay)).buffer)[0] ?? 0;

export function layAt({ columns, cellMeters, bytes }: PavingLay, area: Area, [x, z]: readonly [number, number]): Lay {
  const start = (Math.floor((z - area.north) / cellMeters) * columns + Math.floor((x - area.west) / cellMeters)) * CHANNELS;
  const [high = 0, low = 0, phase = 0, slab = 0] = bytes.subarray(start, start + CHANNELS);
  const slabMeters = (slab * WIDEST_SLAB) / BYTE;
  return { angle: ((high * 256 + low) / WORD) * Math.PI, slab: slabMeters, phase: (phase / BYTE) * slabMeters };
}

export const PAVING_LAY_GLSL = /* glsl */ `
  vec4 laying = vec4(1.0, 0.0, 0.0, 1.0);

  void readLaying(sampler2D layMap, vec2 uv) {
    vec4 code = floor(texture2D(layMap, uv) * 255.0 + 0.5);
    float angle = (code.r * 256.0 + code.g) / 65535.0 * 3.14159265;
    float slab = code.a * ${WIDEST_SLAB.toFixed(1)} / 255.0;
    laying = vec4(cos(angle), sin(angle), code.b / 255.0 * slab, ${SLAB_METERS.toFixed(2)} / slab);
  }

  vec2 laidSpot(vec2 spot) {
    return vec2(spot.x * laying.x + spot.y * laying.y, (spot.y * laying.x - spot.x * laying.y + laying.z) * laying.w);
  }
`;
