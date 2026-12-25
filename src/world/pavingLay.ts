import type { Area, MapSummary } from "./mapPackage";
import { isBrickRoad } from "./brickRoads";
import { nearestOnSegment } from "./segments";

type Walk = Pick<MapSummary["lines"][number], "kind" | "surface" | "bridge" | "tunnel" | "width" | "points">;
export type PavingLay = Readonly<{ columns: number; rows: number; cellMeters: number; bytes: Uint8Array<ArrayBuffer> }>;
export type Lay = Readonly<{ angle: number; slab: number; phase: number }>;

export const SLAB_METERS = 1.8;
const WIDEST_SLAB = 4;
const LARGEST_SIDE = 4096;
const BESIDE = 2.5;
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
  for (let cell = 0; cell < columns * rows; cell++) bytes.set(encodeLay(PLAIN), cell * CHANNELS);
  const segments = lines.filter((line) => isLaidWalk(line) || isBrickRoad(line)).flatMap(({ points, width: walkWidth }) => points.slice(1).map((to, index) => ({ from: points[index] ?? to, to, walkWidth })));
  for (const { from, to, walkWidth } of segments) {
    const code = encodeLay(layOf(from, to, walkWidth));
    const reach = walkWidth / 2 + BESIDE;
    const [firstColumn, lastColumn] = cellsBetween([from[0], to[0]], { origin: area.west, reach, cellMeters, count: columns });
    const [firstRow, lastRow] = cellsBetween([from[1], to[1]], { origin: area.north, reach, cellMeters, count: rows });
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const { distance } = nearestOnSegment(from, to, [area.west + (column + 0.5) * cellMeters, area.north + (row + 0.5) * cellMeters]);
        const cell = row * columns + column;
        const beyond = distance - walkWidth / 2;
        if (beyond > BESIDE || beyond >= (nearest[cell] ?? 0)) continue;
        nearest[cell] = beyond;
        bytes.set(code, cell * CHANNELS);
      }
    }
  }
  return { columns, rows, cellMeters, bytes };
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
