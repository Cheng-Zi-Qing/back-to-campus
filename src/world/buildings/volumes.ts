import type { Area, Building } from "../mapPackage";
import { isInsideRing, reachOf, touches } from "../rings";
import type { Reach, Ring } from "../rings";
import { planPassages } from "./passages";
import type { Passage } from "./passages";
import { blocksWalkers } from "./raised";

type Standing = Pick<Building, "id" | "type" | "eaves" | "roof" | "isRoofMeasured" | "passages"> & Readonly<{ ring: Ring }>;
type Crafted = Readonly<{ withOwnWalls: ReadonlySet<number>; walls: readonly Ring[] }>;
type Footprint = Readonly<{ building: Standing; ring: Ring; reach: Reach; passages: readonly Passage[] }>;
export type Volumes = Readonly<{ topAt: (x: number, z: number, feet?: number) => number; footprints: readonly Footprint[] }>;
export type IndoorCells = Readonly<{ columns: number; rows: number; bytes: Uint8Array<ArrayBuffer> }>;

const INDOORS = 255;
const BODY_HEIGHT = 1.75;
const LEVEL_GROUND = (): number => 0;
const CELL_METERS = 32;
const cellAt = (x: number, z: number): string => `${Math.floor(x / CELL_METERS)},${Math.floor(z / CELL_METERS)}`;
const isUnder = ({ west, east, north, south }: Reach, x: number, z: number): boolean => x >= west && x <= east && z >= north && z <= south;

export function createVolumes(buildings: readonly Standing[], { withOwnWalls, walls, roofAt, groundAt = LEVEL_GROUND }: Crafted & Readonly<{ roofAt: (x: number, z: number) => number; groundAt?: (x: number, z: number) => number }>): Volumes {
  const ownWalls = walls.map((ring) => ({ ring, reach: reachOf(ring) }));
  const footprints = buildings.filter(blocksWalkers).flatMap((building): Footprint[] => {
    const reach = reachOf(building.ring);
    if (!withOwnWalls.has(building.id)) return [{ building, ring: building.ring, reach, passages: planPassages(building, groundAt) }];
    return ownWalls.filter((wall) => touches(wall.reach, reach)).map((wall) => ({ building, passages: [], ...wall }));
  });
  const byCell = new Map<string, Footprint[]>();
  for (const footprint of footprints) {
    for (const key of cellsUnder(footprint.reach)) byCell.set(key, [...(byCell.get(key) ?? []), footprint]);
  }
  return {
    footprints,
    topAt: (x, z, feet = Number.POSITIVE_INFINITY) => (byCell.get(cellAt(x, z)) ?? []).reduce((top, { building, ring, reach, passages }) => {
      if (!isUnder(reach, x, z) || !isInsideRing(ring, x, z) || !isInsideRing(building.ring, x, z)) return top;
      if (passages.some((passage) => feet + BODY_HEIGHT <= passage.top && isInsideRing(passage.ring, x, z))) return top;
      return Math.max(top, building.isRoofMeasured ? Math.max(building.eaves, roofAt(x, z)) : building.roof);
    }, Number.NEGATIVE_INFINITY),
  };
}

function cellsUnder({ west, east, north, south }: Reach): readonly string[] {
  const steps = (from: number, to: number): number[] => {
    const first = Math.floor(from / CELL_METERS);
    return Array.from({ length: Math.floor(to / CELL_METERS) - first + 1 }, (_, step) => (first + step) * CELL_METERS);
  };
  return steps(west, east).flatMap((x) => steps(north, south).map((z) => cellAt(x, z)));
}

export function indoorCells({ footprints }: Volumes, area: Area): IndoorCells {
  const [columns, rows] = [Math.ceil(area.east - area.west), Math.ceil(area.south - area.north)];
  const bytes = new Uint8Array(columns * rows);
  for (const { building, ring, reach } of footprints) {
    const firstRow = Math.max(0, Math.floor(reach.north - area.north));
    const lastRow = Math.min(rows - 1, Math.floor(reach.south - area.north));
    for (let row = firstRow; row <= lastRow; row++) {
      const z = area.north + row + 0.5;
      const ofBuilding = stretchesAcross(building.ring, z);
      for (const wall of ring === building.ring ? ofBuilding : stretchesAcross(ring, z)) {
        for (const own of ofBuilding) fillBetween(Math.max(wall.from, own.from), Math.min(wall.to, own.to), row);
      }
    }
  }
  return { columns, rows, bytes };

  function fillBetween(from: number, to: number, row: number): void {
    const first = Math.max(0, Math.ceil(from - area.west - 0.5));
    const end = Math.min(columns, Math.ceil(to - area.west - 0.5));
    if (end > first) bytes.fill(INDOORS, row * columns + first, row * columns + end);
  }
}

function stretchesAcross(ring: Ring, z: number): readonly Readonly<{ from: number; to: number }>[] {
  const crossings = ring.flatMap(([x1, z1], index) => {
    const [x0, z0] = ring.at(index - 1) ?? [x1, z1];
    return z1 > z !== z0 > z ? [((x0 - x1) * (z - z1)) / (z0 - z1) + x1] : [];
  }).toSorted((one, other) => one - other);
  return crossings.flatMap((from, index) => (index % 2 === 0 ? [{ from, to: crossings[index + 1] ?? from }] : []));
}
