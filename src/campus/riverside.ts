import type { Position, Surface, Terrain } from "../skater/skaterPhysics";

export type Bridge = Readonly<{ id: string; centerZ: number; width: number }>;
export type Facade = "brick" | "limestone" | "concrete" | "glass";
export type Building = Readonly<{
  id: string;
  centerX: number;
  centerZ: number;
  sizeX: number;
  sizeZ: number;
  height: number;
  facade: Facade;
}>;

export const RIVER = { minX: -38, maxX: 38 } as const;
export const WORLD = { minX: -190, maxX: 420, minZ: -560, maxZ: 560 } as const;
export const RIVERWALK = { centerX: 46, width: 6 } as const;
export const MADISON_STREET = { centerX: 150, width: 12 } as const;

export const BRIDGES: readonly Bridge[] = [
  { id: "iowa-avenue", centerZ: 0, width: 18 },
  { id: "burlington-street", centerZ: 340, width: 22 },
  { id: "union-footbridge", centerZ: -230, width: 6 },
];

export const OLD_CAPITOL: Building = {
  id: "old-capitol",
  centerX: 330,
  centerZ: 0,
  sizeX: 36,
  sizeZ: 20,
  height: 13,
  facade: "limestone",
};

export const BUILDINGS: readonly Building[] = [
  OLD_CAPITOL,
  { id: "pentacrest-north-west", centerX: 270, centerZ: -72, sizeX: 22, sizeZ: 62, height: 18, facade: "limestone" },
  { id: "pentacrest-south-west", centerX: 270, centerZ: 72, sizeX: 22, sizeZ: 62, height: 18, facade: "limestone" },
  { id: "pentacrest-north-east", centerX: 388, centerZ: -72, sizeX: 22, sizeZ: 62, height: 18, facade: "limestone" },
  { id: "pentacrest-south-east", centerX: 388, centerZ: 72, sizeX: 22, sizeZ: 62, height: 18, facade: "limestone" },
  { id: "memorial-union", centerX: 100, centerZ: -190, sizeX: 60, sizeZ: 84, height: 17, facade: "brick" },
  { id: "english-philosophy", centerX: 98, centerZ: 190, sizeX: 34, sizeZ: 96, height: 19, facade: "concrete" },
  { id: "main-library", centerX: 230, centerZ: 260, sizeX: 90, sizeZ: 80, height: 16, facade: "brick" },
  { id: "art-west", centerX: -120, centerZ: -70, sizeX: 60, sizeZ: 26, height: 13, facade: "glass" },
  { id: "theatre", centerX: -100, centerZ: -330, sizeX: 64, sizeZ: 54, height: 18, facade: "brick" },
  { id: "west-hall", centerX: -140, centerZ: 252, sizeX: 34, sizeZ: 90, height: 21, facade: "brick" },
];

export const SPAWN: Readonly<{ position: Position; heading: number }> = {
  position: { x: 50, y: 0, z: 42 },
  heading: 1.98,
};

export const riversideTerrain: Terrain = { surfaceAt };

function surfaceAt(x: number, z: number): Surface {
  if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) return { kind: "solid" };
  if (BUILDINGS.some((building) => isInside(building, x, z))) return { kind: "solid" };
  const overRiver = x > RIVER.minX && x < RIVER.maxX;
  return overRiver && !BRIDGES.some((bridge) => isOnBridge(bridge, z))
    ? { kind: "water" }
    : { kind: "ground", height: 0 };
}

export function isInside({ centerX, centerZ, sizeX, sizeZ }: Building, x: number, z: number, margin = 0): boolean {
  return Math.abs(x - centerX) <= sizeX / 2 + margin && Math.abs(z - centerZ) <= sizeZ / 2 + margin;
}

function isOnBridge({ centerZ, width }: Bridge, z: number): boolean {
  return Math.abs(z - centerZ) <= width / 2;
}
