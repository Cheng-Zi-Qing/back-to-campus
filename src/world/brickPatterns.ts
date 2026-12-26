import { z } from "zod";
import { requirePresent } from "../invariant";
import { insideAlong, isInsideRing, reachOf, touches } from "./rings";
import type { Reach, Ring } from "./rings";
import { subdivide } from "./streets/ribbon";

const spotSchema = z.tuple([z.number(), z.number()]);
const weaveSchema = z.object({
  origin: spotSchema.readonly(),
  degrees: z.number(),
  side: z.number().positive(),
  rows: z.array(z.array(z.string()).min(1).readonly()).min(1).readonly(),
  seam: z.object({ color: z.string(), width: z.number().positive() }).optional(),
});
const ringSchema = z.array(spotSchema.readonly()).min(3).readonly();
const layerSchema = z.union([z.object({ ring: ringSchema, color: z.string(), finish: z.literal("slabs").optional() }), z.object({ ring: ringSchema, weave: weaveSchema })]);
export const brickPatternsSchema = z.object({
  colors: z.record(z.string(), z.string().regex(/^#[0-9a-f]{6}$/)),
  areas: z.array(z.object({ copies: z.array(spotSchema.readonly()).min(1).readonly().optional(), layers: z.array(layerSchema).min(1).readonly() })).min(1).readonly(),
});

export type BrickPatterns = z.infer<typeof brickPatternsSchema>;
type Layer = z.infer<typeof layerSchema>;
type Weave = z.infer<typeof weaveSchema>;
type PlacedLayer = Readonly<{ ring: Ring; isSlabs: boolean; colorAt: (x: number, z: number) => string }>;
export type PatternPlan = Readonly<{ columns: number; rows: number; cellMeters: number; reach: Reach; bytes: Uint8Array<ArrayBuffer>; slabs: Uint8Array<ArrayBuffer> }>;

const FINEST_CELL = 0.08;
const LARGEST_SIDE = 4096;
const MARGIN = 1;
const CHANNELS = 4;
const OPAQUE = 255;
const LOOK_EVERY = 0.25;
const NOWHERE: PatternPlan = { columns: 1, rows: 1, cellMeters: 1, reach: { west: 0, east: 1, north: 0, south: 1 }, bytes: new Uint8Array(CHANNELS), slabs: new Uint8Array(1) };

const wrapped = (value: number, count: number): number => ((value % count) + count) % count;

function weaveColor({ origin, degrees, side, rows, seam }: Weave, x: number, z: number): string {
  const turn = (degrees * Math.PI) / 180;
  const [right, down] = [x - origin[0], z - origin[1]];
  const along = (right * Math.cos(turn) + down * Math.sin(turn)) / side + 0.5;
  const across = (down * Math.cos(turn) - right * Math.sin(turn)) / side + 0.5;
  const strip = Math.floor(across);
  if (seam && Math.abs(across - Math.round(across)) * side < seam.width / 2) return seam.color;
  const row = requirePresent(rows[wrapped(strip, rows.length)], "weave row");
  return requirePresent(row[wrapped(Math.floor(along), row.length)], "weave color");
}

const colorOf = (layer: Layer, x: number, z: number): string => ("weave" in layer ? weaveColor(layer.weave, x, z) : layer.color);

function placedLayers({ areas }: BrickPatterns): readonly PlacedLayer[] {
  return areas.flatMap(({ copies = [[0, 0]], layers }) =>
    copies.flatMap(([right, down]) =>
      layers.map((layer): PlacedLayer => ({ ring: layer.ring.map(([x, z]) => [x + right, z + down] as const), isSlabs: "finish" in layer && layer.finish === "slabs", colorAt: (x, z) => colorOf(layer, x - right, z - down) })),
    ),
  );
}

export function planBrickPatterns(patterns: BrickPatterns | undefined): PatternPlan {
  if (!patterns) return NOWHERE;
  const layers = placedLayers(patterns);
  const reach = reachOf(layers.flatMap(({ ring }) => ring), MARGIN);
  const [width, depth] = [reach.east - reach.west, reach.south - reach.north];
  const cellMeters = Math.max(FINEST_CELL, Math.max(width, depth) / LARGEST_SIDE);
  const [columns, rows] = [Math.ceil(width / cellMeters), Math.ceil(depth / cellMeters)];
  const plan: PatternPlan = { columns, rows, cellMeters, reach: { ...reach, east: reach.west + columns * cellMeters, south: reach.north + rows * cellMeters }, bytes: new Uint8Array(columns * rows * CHANNELS), slabs: new Uint8Array(columns * rows) };
  const inks = new Map(Object.entries(patterns.colors).map(([name, hex]) => [name, [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))]));
  for (const layer of layers) layBricks(plan, layer, (name) => requirePresent(inks.get(name), `brick color ${name}`));
  return plan;
}

function layBricks({ columns, rows, cellMeters, reach, bytes, slabs }: PatternPlan, { ring, isSlabs, colorAt }: PlacedLayer, inkOf: (name: string) => readonly number[]): void {
  const own = reachOf(ring);
  const [firstColumn, lastColumn] = [Math.floor((own.west - reach.west) / cellMeters), Math.min(columns - 1, Math.ceil((own.east - reach.west) / cellMeters))];
  const [firstRow, lastRow] = [Math.floor((own.north - reach.north) / cellMeters), Math.min(rows - 1, Math.ceil((own.south - reach.north) / cellMeters))];
  for (let row = firstRow; row <= lastRow; row++) {
    const z = reach.north + (row + 0.5) * cellMeters;
    const isInside = insideAlong(ring, z);
    for (let column = firstColumn; column <= lastColumn; column++) {
      const x = reach.west + (column + 0.5) * cellMeters;
      if (!isInside(x)) continue;
      bytes.set([...inkOf(colorAt(x, z)), OPAQUE], (row * columns + column) * CHANNELS);
      slabs[row * columns + column] = isSlabs ? OPAQUE : 0;
    }
  }
}

function cellAt({ columns, rows, cellMeters, reach }: PatternPlan, [x, z]: readonly [number, number]): number | undefined {
  const [column, row] = [Math.floor((x - reach.west) / cellMeters), Math.floor((z - reach.north) / cellMeters)];
  return column < 0 || row < 0 || column >= columns || row >= rows ? undefined : row * columns + column;
}

export function isSlabAt(plan: PatternPlan, spot: readonly [number, number]): boolean {
  const cell = cellAt(plan, spot);
  return cell !== undefined && plan.slabs[cell] === OPAQUE;
}

export function patternColorAt(plan: PatternPlan, spot: readonly [number, number]): string | undefined {
  const cell = cellAt(plan, spot);
  if (cell === undefined) return undefined;
  const [red = 0, green = 0, blue = 0, isLaid = 0] = plan.bytes.subarray(cell * CHANNELS);
  return isLaid ? `#${[red, green, blue].map((part) => part.toString(16).padStart(2, "0")).join("")}` : undefined;
}

export function trimmedAtBricks(patterns: BrickPatterns | undefined): (points: Ring) => readonly Ring[] {
  const rings = patterns ? placedLayers(patterns).map(({ ring }) => ({ ring, reach: reachOf(ring) })) : [];
  return (points) => {
    const own = reachOf(points);
    const near = rings.filter(({ reach }) => touches(own, reach));
    if (near.length === 0) return [points];
    const steps = subdivide(points, LOOK_EVERY);
    const isLaid = steps.map(([x, z]) => near.some(({ ring }) => isInsideRing(ring, x, z)));
    if (!isLaid.includes(true)) return [points];
    const starts = steps.flatMap((_, index) => (!isLaid[index] && (index === 0 || isLaid[index - 1]) ? [index] : []));
    return starts.map((start) => {
      const stop = isLaid.indexOf(true, start);
      return steps.slice(start, stop === -1 ? undefined : stop);
    }).filter((run) => run.length > 1);
  };
}

export const BRICK_PATTERN_GLSL = /* glsl */ `
  vec4 patternAt(sampler2D patternMap, vec4 patternArea, vec2 spot) {
    vec2 uv = (spot - patternArea.xy) / patternArea.zw;
    vec4 laid = texture2D(patternMap, uv);
    float isOver = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    return vec4(pow(laid.rgb / max(laid.a, 0.01), vec3(2.2)), laid.a * isOver);
  }
`;
