import { BoxGeometry, BufferGeometry, Float32BufferAttribute, LatheGeometry, Matrix4, Vector2, Vector3 } from "three";
import { InvariantError, requirePresent } from "../invariant";

export type PlanPoint = Readonly<{ x: number; z: number }>;
export type ProfilePoint = Readonly<{ out: number; y: number }>;
export type Opening = Readonly<{ x: number; bottom: number; width: number; height: number }>;
export type FacadeFrame = Readonly<{ matrix: Matrix4; width: number }>;
type Corner = readonly [number, number, number];

const UP = new Vector3(0, 1, 0);

export function facadeFrame(start: PlanPoint, end: PlanPoint): FacadeFrame {
  const walk = new Vector3(end.x - start.x, 0, end.z - start.z);
  const width = walk.length();
  const right = walk.divideScalar(-width);
  const outward = new Vector3().crossVectors(right, UP);
  const matrix = new Matrix4().makeBasis(right, UP, outward).setPosition(end.x, 0, end.z);
  return { matrix, width };
}

export const placedIn = (frame: FacadeFrame, x: number, y: number, z: number): Matrix4 =>
  frame.matrix.clone().multiply(new Matrix4().makeTranslation(x, y, z));

export function quadsGeometry(quads: readonly (readonly [Corner, Corner, Corner, Corner])[]): BufferGeometry {
  const points = quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flat());
  const geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

type WallSpec = Readonly<{ width: number; bottom: number; top: number; openings: readonly Opening[]; reveal: number }>;

const OPENING_SLACK = 0.001;

function requireWithinWall(width: number, { x, bottom, width: size }: Opening): void {
  if (x - size / 2 >= -OPENING_SLACK && x + size / 2 <= width + OPENING_SLACK) return;
  throw new InvariantError(`Opening at ${x.toFixed(2)}, ${bottom.toFixed(2)}, ${size.toFixed(2)} m wide, sticks out past the end of a wall ${width.toFixed(2)} m wide`);
}

export function wallGeometry({ width, bottom, top, openings, reveal }: WallSpec): BufferGeometry {
  for (const opening of openings) requireWithinWall(width, opening);
  const xs = sortedUnique([0, width, ...openings.flatMap(({ x, width: size }) => [x - size / 2, x + size / 2])]);
  const ys = sortedUnique([bottom, top, ...openings.flatMap(({ bottom: sill, height }) => [sill, sill + height])]);
  const isOpen = (x: number, y: number): boolean =>
    openings.some((opening) => Math.abs(x - opening.x) < opening.width / 2 && y > opening.bottom && y < opening.bottom + opening.height);
  const cells = pairs(xs).flatMap(([x0, x1]) =>
    pairs(ys)
      .filter(([y0, y1]) => !isOpen((x0 + x1) / 2, (y0 + y1) / 2))
      .map(([y0, y1]) => [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]] as const),
  );
  return quadsGeometry([...cells, ...openings.flatMap((opening) => revealQuads(opening, reveal))]);
}

function revealQuads({ x, bottom, width, height }: Opening, depth: number) {
  const [x0, x1, y0, y1, back] = [x - width / 2, x + width / 2, bottom, bottom + height, -depth];
  return [
    [[x0, y0, 0], [x0, y1, 0], [x0, y1, back], [x0, y0, back]],
    [[x1, y0, back], [x1, y1, back], [x1, y1, 0], [x1, y0, 0]],
    [[x0, y0, back], [x1, y0, back], [x1, y0, 0], [x0, y0, 0]],
    [[x0, y1, 0], [x1, y1, 0], [x1, y1, back], [x0, y1, back]],
  ] as const;
}

const sortedUnique = (values: readonly number[]): number[] =>
  [...values].sort((a, b) => a - b).filter((value, index, all) => index === 0 || value - (all[index - 1] ?? 0) > 1e-6);

const pairs = (values: readonly number[]): (readonly [number, number])[] =>
  values.slice(1).map((value, index) => [values[index] ?? value, value] as const);

type SweepSpec = Readonly<{ path: readonly PlanPoint[]; closed: boolean; profile: readonly ProfilePoint[] }>;

const ROUND_BELOW = Math.cos(Math.PI / 9);
export const LAID_UV = "laidUv";

export function sweepGeometry({ path, closed, profile }: SweepSpec): BufferGeometry {
  const rings = profile.map(({ out, y }) => ({ y, points: offsetPath(path, closed, out) }));
  const edges = pathEdges(path, closed);
  const at = (ring: (typeof rings)[number], point: number): Corner => {
    const { x, z } = requirePresent(ring.points[point], "sweep corner");
    return [x, ring.y, z];
  };
  const quads = rings.slice(1).flatMap((upper, index) => {
    const lower = requirePresent(rings[index], "lower sweep ring");
    return edges.map(({ from, to }) => [at(lower, to), at(lower, from), at(upper, from), at(upper, to)] as const);
  });
  const geometry = quadsGeometry(quads);
  return edges.some(({ isRound }) => isRound) ? roundedSweep(geometry, edges, profile) : geometry;
}

type PathEdge = Readonly<{ from: number; to: number; start: PlanPoint; end: PlanPoint; isRound: boolean; near: number; far: number }>;

function pathEdges(path: readonly PlanPoint[], closed: boolean): PathEdge[] {
  const count = closed ? path.length : path.length - 1;
  const flat = Array.from({ length: count }, (_, from) => {
    const to = (from + 1) % path.length;
    const [a, b] = [requirePresent(path[from], "edge start"), requirePresent(path[to], "edge end")];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    return { from, to, length, facing: { x: (b.z - a.z) / length, z: -(b.x - a.x) / length } };
  });
  const joined = (own: PlanPoint, other: PlanPoint | undefined): PlanPoint => {
    if (other === undefined || own.x * other.x + own.z * other.z < ROUND_BELOW) return own;
    const size = Math.hypot(own.x + other.x, own.z + other.z);
    return { x: (own.x + other.x) / size, z: (own.z + other.z) / size };
  };
  return flat.map(({ from, to, length, facing }, index) => {
    const start = joined(facing, flat[closed ? (index + count - 1) % count : index - 1]?.facing);
    const end = joined(facing, flat[closed ? (index + 1) % count : index + 1]?.facing);
    const near = flat.slice(0, index).reduce((sum, edge) => sum + edge.length, 0);
    const isRound = [start, end].some(({ x, z }) => Math.hypot(x - facing.x, z - facing.z) > 1e-6);
    return { from, to, start, end, isRound, near, far: near + length };
  });
}

function roundedSweep(geometry: BufferGeometry, edges: readonly PathEdge[], profile: readonly ProfilePoint[]): BufferGeometry {
  const position = geometry.getAttribute("position");
  const steps = profile.slice(1).map((point, index) => {
    const before = profile[index] ?? point;
    const size = Math.hypot(point.out - before.out, point.y - before.y) || 1;
    return { outward: (point.y - before.y) / size, up: -(point.out - before.out) / size };
  });
  const corners = steps.flatMap(({ outward, up }) =>
    edges.flatMap(({ start, end, near, far }) =>
      [end, start, start, end, start, end].map((facing, corner) => ({ outward, up, facing, along: [1, 2, 4].includes(corner) ? near : far })),
    ),
  );
  const normals = corners.flatMap(({ outward, up, facing }) => [facing.x * outward, up, facing.z * outward]);
  const uvs = corners.flatMap(({ outward, up, along }, vertex) =>
    Math.abs(up) > 0.75 ? [position.getX(vertex), position.getZ(vertex)] : [-Math.sign(outward) * along, position.getY(vertex)],
  );
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3)).setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.userData = { [LAID_UV]: true };
  return geometry;
}

export function northSideEastward(outline: readonly PlanPoint[]): readonly PlanPoint[] {
  const doubleArea = outline.reduce((sum, { x, z }, index) => {
    const before = requirePresent(outline.at(index - 1), "corner before");
    return sum + before.x * z - x * before.z;
  }, 0);
  return doubleArea < 0 ? outline.toReversed() : outline;
}

export function offsetPath(path: readonly PlanPoint[], closed: boolean, distance: number): PlanPoint[] {
  const normalAfter = (index: number): PlanPoint | null => {
    if (!closed && (index < 0 || index >= path.length - 1)) return null;
    const from = requirePresent(path[(index + path.length) % path.length], "path start");
    const to = requirePresent(path[(index + 1 + path.length) % path.length], "path end");
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    return { x: (to.z - from.z) / length, z: -(to.x - from.x) / length };
  };
  return path.map(({ x, z }, index) => {
    const after = normalAfter(index);
    const before = normalAfter(index - 1);
    const a = before ?? requirePresent(after, "path normal");
    const b = after ?? a;
    const miter = distance / (1 + a.x * b.x + a.z * b.z);
    return { x: x + (a.x + b.x) * miter, z: z + (a.z + b.z) * miter };
  });
}

export const rectanglePath = (centerX: number, centerZ: number, sizeX: number, sizeZ: number): PlanPoint[] => [
  { x: centerX - sizeX / 2, z: centerZ - sizeZ / 2 },
  { x: centerX + sizeX / 2, z: centerZ - sizeZ / 2 },
  { x: centerX + sizeX / 2, z: centerZ + sizeZ / 2 },
  { x: centerX - sizeX / 2, z: centerZ + sizeZ / 2 },
];

export const regularPath = (sides: number, apothem: number): PlanPoint[] =>
  Array.from({ length: sides }, (_, index) => {
    const angle = ((index + 0.5) / sides) * Math.PI * 2;
    const radius = apothem / Math.cos(Math.PI / sides);
    return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
  });

export const boxBetween = (min: Corner, max: Corner): BufferGeometry =>
  new BoxGeometry(max[0] - min[0], max[1] - min[1], max[2] - min[2]).translate(
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  );

type ColumnSpec = Readonly<{ height: number; bottomRadius: number; topRadius: number; flutes: number }>;

const FLUTE_DEPTH = 0.075;
const SEGMENTS_PER_FLUTE = 4;
const SHAFT_RINGS = 6;

export function flutedShaft({ height, bottomRadius, topRadius, flutes }: ColumnSpec): BufferGeometry {
  const segments = flutes * SEGMENTS_PER_FLUTE;
  const point = (ring: number, segment: number): Corner => {
    const rise = ring / SHAFT_RINGS;
    const entasis = bottomRadius + (topRadius - bottomRadius) * rise ** 1.6;
    const angle = (segment / segments) * Math.PI * 2;
    const radius = entasis * (1 - FLUTE_DEPTH * Math.abs(Math.sin((angle * flutes) / 2)));
    return [Math.cos(angle) * radius, rise * height, Math.sin(angle) * radius];
  };
  const quads = Array.from({ length: SHAFT_RINGS * segments }, (_, index) => {
    const ring = Math.floor(index / segments);
    const segment = index % segments;
    return [point(ring, segment + 1), point(ring, segment), point(ring + 1, segment), point(ring + 1, segment + 1)] as const;
  });
  return quadsGeometry(quads);
}

export const turned = (profile: readonly (readonly [number, number])[], segments: number): BufferGeometry =>
  new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), segments);
