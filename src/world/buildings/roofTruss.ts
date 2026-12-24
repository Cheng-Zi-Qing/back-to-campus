import type { Building } from "../mapPackage";
import { isInsideRing, longEdges } from "../rings";
import { tintOf } from "./meshWriter";
import type { Spot, Writer } from "./meshWriter";

type RoofTruss = NonNullable<NonNullable<Building["look"]>["roofTruss"]>;
export type Beam = Readonly<{ from: Spot; to: Spot }>;
type TrussSite = Readonly<{ ring: Building["ring"]; roofTop: number; truss: RoofTruss }>;
type Cell = Readonly<{ column: number; row: number }>;

const THICKNESS = 0.42;
const QUARTERS = [0, 1, 2, 3] as const;
const FEET = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const;

export function planRoofTruss({ ring, roofTop, truss: { module, height } }: TrussSite): Beam[] {
  const [alongX, alongZ] = longestDirection(ring);
  const [middleX, middleZ] = [0, 1].map((axis) => middleOf(ring.map((point) => point[axis as 0 | 1]))) as [number, number];
  const reach = Math.ceil(Math.max(...ring.map(([x, z]) => Math.hypot(x - middleX, z - middleZ))) / module);
  const spotAt = (column: number, row: number, y: number): Spot => {
    const [along, across] = [(column + 0.5) * module, (row + 0.5) * module];
    return [middleX + alongX * along - alongZ * across, y, middleZ + alongZ * along + alongX * across];
  };
  const feetOf = ({ column, row }: Cell): Spot[] => FEET.map(([right, down]) => spotAt(column + right, row + down, roofTop));
  const span = Array.from({ length: 2 * reach + 1 }, (_, index) => index - reach);
  const cells = span.flatMap((column) => span.map((row): Cell => ({ column, row }))).filter((cell) => feetOf(cell).every(([x, , z]) => isInsideRing(ring, x, z)));
  const standing = new Set(cells.map(({ column, row }) => `${column},${row}`));
  return cells.flatMap(({ column, row }) => {
    const peak = spotAt(column, row, roofTop + height);
    const legs = feetOf({ column, row }).map((foot): Beam => ({ from: foot, to: peak }));
    const ties = [[column + 1, row], [column, row + 1]].filter((next) => standing.has(next.join())).map(([nextColumn = 0, nextRow = 0]): Beam => ({ from: peak, to: spotAt(nextColumn, nextRow, roofTop + height) }));
    return [...legs, ...ties];
  });
}

const middleOf = (values: readonly number[]): number => (Math.min(...values) + Math.max(...values)) / 2;

function longestDirection(ring: Building["ring"]): readonly [number, number] {
  const corners = longEdges(ring);
  const edges = corners.map((to, index) => {
    const from = corners.at(index - 1) ?? to;
    return { x: to.x - from.x, z: to.z - from.z, length: Math.hypot(to.x - from.x, to.z - from.z) };
  });
  const longest = edges.reduce((best, edge) => (edge.length > best.length ? edge : best), { x: 1, z: 0, length: 0 });
  return longest.length === 0 ? [1, 0] : [longest.x / longest.length, longest.z / longest.length];
}

export function writeRoofTruss(writer: Writer, beams: readonly Beam[], color: string): void {
  const tint = tintOf(color);
  for (const { from, to } of beams) {
    const [x, y, z] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const [flat, length] = [Math.hypot(x, z), Math.hypot(x, y, z)];
    const half = THICKNESS / 2;
    const side: Spot = [(-z / flat) * half, 0, (x / flat) * half];
    const up: Spot = [((-x * y) / (flat * length)) * half, (flat / length) * half, ((-z * y) / (flat * length)) * half];
    const cornerAt = (end: Spot, quarter: number): Spot => {
      const [across, above] = [quarter % 4 === 0 || quarter % 4 === 3 ? 1 : -1, quarter % 4 < 2 ? 1 : -1];
      return [end[0] + side[0] * across + up[0] * above, end[1] + up[1] * above, end[2] + side[2] * across + up[2] * above];
    };
    for (const quarter of QUARTERS) writer.quad([cornerAt(from, quarter), cornerAt(to, quarter), cornerAt(to, quarter + 1), cornerAt(from, quarter + 1)], tint);
  }
}
