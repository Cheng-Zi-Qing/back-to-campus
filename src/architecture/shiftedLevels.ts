import { Matrix4, Vector3 } from "three";
import { requirePresent } from "../invariant";
import { isInsideRing } from "../world/rings";
import type { Ring } from "../world/rings";
import { addPlane, addWall } from "./curvedBands";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";
import { addFlatTop, addWindowedWall } from "./windowedBlock";
import type { WindowSpot } from "./windowedBlock";

export type Run = Readonly<{ wall: FacadeMaterial; points: readonly PlanPoint[]; bend?: number }>;
export type Level = Readonly<{ bottom: number; top: number; runs: readonly Run[] }>;
export type LevelWindow = Readonly<{ level: number; at: PlanPoint; sill: number; width: number; height: number; isVeiled: boolean }>;
export type ShiftedLevels = Readonly<{ levels: readonly Level[]; windows: readonly LevelWindow[]; court: FacadeMaterial; veil: FacadeMaterial; soffit: FacadeMaterial; parapet: number }>;
type Path = Readonly<{ wall: FacadeMaterial; points: readonly PlanPoint[] }>;

const BEND_STEPS = 7;
const EDGE = { high: 0.14, out: 0.06 } as const;
const GUARD = { high: 1, thick: 0.05, step: 0.5, probe: 0.25 } as const;

export function bentPath(points: readonly PlanPoint[], bend: number): readonly PlanPoint[] {
  return points.flatMap((corner, index) => {
    const [before, after] = [points[index - 1], points[index + 1]];
    if (before === undefined || after === undefined || bend === 0) return [corner];
    const [start, end] = [before, after].map((other) => towards(corner, other, bend)) as [PlanPoint, PlanPoint];
    return Array.from({ length: BEND_STEPS + 1 }, (_, step): PlanPoint => {
      const t = step / BEND_STEPS;
      const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
      return { x: a * start.x + b * corner.x + c * end.x, z: a * start.z + b * corner.z + c * end.z };
    });
  });
}

function towards(corner: PlanPoint, other: PlanPoint, distance: number): PlanPoint {
  const [dx, dz] = [other.x - corner.x, other.z - corner.z];
  const share = Math.min(distance / Math.hypot(dx, dz), 0.48);
  return { x: corner.x + dx * share, z: corner.z + dz * share };
}

export function levelPaths(runs: readonly Run[]): readonly Path[] {
  return runs.map(({ wall, points, bend = 0 }, index) => {
    const next = requirePresent(runs[(index + 1) % runs.length]?.points[0], "next wall");
    return { wall, points: bentPath([...points, next], bend) };
  });
}

export const levelOutline = (runs: readonly Run[]): readonly PlanPoint[] => levelPaths(runs).flatMap(({ points }) => points.slice(0, -1));

export const levelRing = (runs: readonly Run[]): Ring => levelOutline(runs).map(({ x, z }) => [x, z] as const);

export const filledRing = (runs: readonly Run[], court: FacadeMaterial): Ring =>
  runs.flatMap(({ wall, points }) => (wall === court ? points.slice(0, 1) : points)).map(({ x, z }) => [x, z] as const);

export type WallSpan = Readonly<{ frame: FacadeFrame; wall: FacadeMaterial; from: PlanPoint; to: PlanPoint }>;

export const straightWalls = (runs: readonly Run[], court: FacadeMaterial): readonly WallSpan[] =>
  levelPaths(runs).filter(({ wall }) => wall !== court).flatMap(({ wall, points }) => points.slice(1).map((to, index): WallSpan => {
    const from = requirePresent(points[index], "wall start");
    return { wall, from, to, frame: facadeFrame(from, to) };
  }));

export function placeOnWall(walls: readonly WallSpan[], { at, width }: Pick<LevelWindow, "at" | "width">): Readonly<{ index: number; x: number }> | undefined {
  return walls
    .map(({ frame }, index) => {
      const spot = new Vector3(at.x, 0, at.z).applyMatrix4(new Matrix4().copy(frame.matrix).invert());
      return { index, x: spot.x, away: Math.abs(spot.z), fits: spot.x > width / 2 && spot.x < frame.width - width / 2 };
    })
    .filter(({ fits }) => fits)
    .sort((a, b) => a.away - b.away)[0];
}

export function addShiftedLevels(kit: Kit, spec: ShiftedLevels): void {
  spec.levels.forEach((level, index) => {
    addSolidWalls(kit, spec, index);
    for (const { wall, points } of levelPaths(level.runs)) if (wall === spec.court) addCourtWall(kit, { wall, points }, level);
    const above = spec.levels[index + 1];
    const outline = levelOutline(level.runs);
    if (index > 0) addPlane(kit, { outline, height: level.bottom, material: spec.soffit, facing: "down" });
    if (above === undefined) return addFlatTop(kit, { outline, top: level.top, drop: spec.parapet, wall: spec.soffit, trim: "steel" });
    addPlane(kit, { outline, height: level.top, material: "roof", facing: "up" });
    addGuards(kit, { level, above, court: spec.court });
  });
}

function addSolidWalls(kit: Kit, { levels, windows, court, veil }: ShiftedLevels, index: number): void {
  const { runs, bottom, top } = requirePresent(levels[index], "level");
  const walls = straightWalls(runs, court);
  const placed = windows.filter(({ level }) => level === index).map((window) => ({ window, spot: requirePresent(placeOnWall(walls, window), "wall for the window") }));
  walls.forEach(({ frame, wall }, wallIndex) => {
    const own = placed.filter(({ spot }) => spot.index === wallIndex);
    const open = own.filter(({ window }) => !window.isVeiled).map(({ window: { sill, width, height }, spot }): WindowSpot => ({ opening: { x: spot.x, bottom: sill, width, height }, panes: [1, 1] }));
    addWindowedWall(kit, frame, { foot: bottom, top, windows: open, wall, trim: wall, frameMaterial: "steel" });
    for (const { window: { sill, width, height, isVeiled }, spot } of own) {
      if (isVeiled) addBox(kit, frame, veil, { x: spot.x, bottom: sill, top: sill + height, width, back: 0, front: 0.015 });
    }
  });
}

function addCourtWall(kit: Kit, { wall, points }: Path, { bottom, top }: Level): void {
  addWall(kit, { path: points, closed: false, bottom, top, material: wall });
  for (const [low, high] of [[bottom, bottom + EDGE.high], [top - EDGE.high, top]] as const) {
    points.slice(1).forEach((to, index) => {
      const frame = facadeFrame(requirePresent(points[index], "court corner"), to);
      addBox(kit, frame, "steel", { x: frame.width / 2, bottom: low, top: high, width: frame.width, back: 0, front: EDGE.out });
    });
  }
}

export function openEdges({ from, to }: Pick<WallSpan, "from" | "to">, isOpen: (spot: PlanPoint) => boolean): readonly (readonly [number, number])[] {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const count = Math.max(1, Math.ceil(length / GUARD.step));
  const [ux, uz] = [(to.x - from.x) / length, (to.z - from.z) / length];
  return Array.from({ length: count }, (_, step) => [(step * length) / count, ((step + 1) * length) / count] as const)
    .filter(([start, end]) => {
      const middle = (start + end) / 2;
      return isOpen({ x: from.x + ux * middle - uz * GUARD.probe, z: from.z + uz * middle + ux * GUARD.probe });
    })
    .reduce<readonly (readonly [number, number])[]>((joined, [start, end]) => {
      const last = joined.at(-1);
      return last !== undefined && Math.abs(last[1] - start) < 1e-6 ? [...joined.slice(0, -1), [last[0], end]] : [...joined, [start, end]];
    }, []);
}

function addGuards(kit: Kit, { level, above, court }: Readonly<{ level: Level; above: Level; court: FacadeMaterial }>): void {
  const [solid, filled] = [levelRing(above.runs), filledRing(above.runs, court)];
  const isTerrace = ({ x, z }: PlanPoint): boolean => isInsideRing(filled, x, z) && !isInsideRing(solid, x, z);
  for (const { points } of levelPaths(level.runs)) {
    points.slice(1).forEach((to, index) => {
      const from = requirePresent(points[index], "guard corner");
      const frame = facadeFrame(from, to);
      for (const [start, end] of openEdges({ from, to }, isTerrace)) {
        const x = frame.width - (start + end) / 2;
        addBox(kit, frame, "frostedGlass", { x, bottom: level.top, top: level.top + GUARD.high, width: end - start, back: -GUARD.thick, front: 0 });
        addBox(kit, frame, "steel", { x, bottom: level.top + GUARD.high, top: level.top + GUARD.high + 0.04, width: end - start, back: -GUARD.thick - 0.02, front: 0.02 });
      }
    });
  }
}
