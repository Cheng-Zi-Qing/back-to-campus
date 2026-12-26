import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

export type Rect = Readonly<{ left: number; right: number; bottom: number; top: number }>;
export type Patch = Rect & Readonly<{ material: FacadeMaterial }>;
export type PatchworkWall = Rect & Readonly<{ base: FacadeMaterial; patches: readonly Patch[]; openings: readonly Rect[]; reveal: number }>;
type Corner = readonly [number, number, number];
type Quad = readonly [Corner, Corner, Corner, Corner];
type Tile = Readonly<{ material: FacadeMaterial; quad: Quad }>;

export function addPatchworkWall(kit: Kit, frame: FacadeFrame, wall: PatchworkWall): void {
  const tiles = tilesOf(wall);
  for (const material of new Set(tiles.map((tile) => tile.material))) {
    kit.add(material, quadsGeometry(tiles.filter((tile) => tile.material === material).map(({ quad }) => quad)), frame.matrix);
  }
}

function tilesOf(wall: PatchworkWall): readonly Tile[] {
  const rects = [...wall.patches, ...wall.openings];
  const columns = steps([wall.left, wall.right, ...rects.flatMap(({ left, right }) => [left, right])], wall.left, wall.right);
  const rows = steps([wall.bottom, wall.top, ...rects.flatMap(({ bottom, top }) => [bottom, top])], wall.bottom, wall.top);
  const isOpen = ([x, y]: readonly [number, number]): boolean => wall.openings.some((opening) => holds(opening, x, y));
  const materialAt = (x: number, y: number): FacadeMaterial => wall.patches.findLast((patch) => holds(patch, x, y))?.material ?? wall.base;
  return columns.flatMap(([left, right], column) =>
    rows.flatMap(([bottom, top], row): readonly Tile[] => {
      const middle = [(left + right) / 2, (bottom + top) / 2] as const;
      if (!isOpen(middle)) return [{ material: materialAt(...middle), quad: [[left, bottom, 0], [right, bottom, 0], [right, top, 0], [left, top, 0]] }];
      const rim = (beside: readonly [number, number] | undefined, across: "column" | "row", quad: Quad): readonly Tile[] => {
        if (beside === undefined) return [];
        const spot = across === "column" ? ([(beside[0] + beside[1]) / 2, middle[1]] as const) : ([middle[0], (beside[0] + beside[1]) / 2] as const);
        return isOpen(spot) ? [] : [{ material: materialAt(...spot), quad }];
      };
      const back = -wall.reveal;
      return [
        ...rim(columns[column - 1], "column", [[left, bottom, 0], [left, top, 0], [left, top, back], [left, bottom, back]]),
        ...rim(columns[column + 1], "column", [[right, bottom, back], [right, top, back], [right, top, 0], [right, bottom, 0]]),
        ...rim(rows[row - 1], "row", [[left, bottom, back], [right, bottom, back], [right, bottom, 0], [left, bottom, 0]]),
        ...rim(rows[row + 1], "row", [[left, top, 0], [right, top, 0], [right, top, back], [left, top, back]]),
      ];
    }),
  );
}

const holds = ({ left, right, bottom, top }: Rect, x: number, y: number): boolean => x > left && x < right && y > bottom && y < top;

function steps(values: readonly number[], from: number, to: number): readonly (readonly [number, number])[] {
  const inside = values.filter((value) => value >= from && value <= to).toSorted((a, b) => a - b);
  const unique = inside.filter((value, index) => index === 0 || value - (inside[index - 1] ?? 0) > 1e-6);
  return unique.slice(1).map((value, index) => [unique[index] ?? value, value] as const);
}
