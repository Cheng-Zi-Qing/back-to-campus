import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildStanleyLobby, stanleyDecks, STANLEY_HALL_ID, stanleyWalls } from "./stanleyHall";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const hall = buildings.find(({ id }) => id === STANLEY_HALL_ID);

type Doorway = Readonly<{ name: string; x: number; z: number; floor: number }>;
const DOORWAYS: readonly Doorway[] = [
  { name: "at the top of the stairs", x: 37, z: -517.8, floor: 4.8 },
  { name: "level with the pavement, under the landing", x: 34.4, z: -516.8, floor: 2.15 },
  { name: "from the courtyard into the link", x: 38.6, z: -539.1, floor: 4.6 },
];
const DOOR_REACH = 1.2;

describe("Stanley Residence Hall lobby", () => {
  it.each(DOORWAYS)("has a glass door $name that a visitor can stand in front of", ({ x, z, floor }) => {
    const glass = buildStanleyLobby().get("curtainGlass")?.getAttribute("position");
    const heights = Array.from({ length: glass?.count ?? 0 }, (_, index) => index)
      .filter((index) => Math.hypot((glass?.getX(index) ?? 0) - x, (glass?.getZ(index) ?? 0) - z) < DOOR_REACH)
      .map((index) => (glass?.getY(index) ?? 0) - floor);
    expect(Math.min(...heights)).toBeLessThan(0.4);
    expect(Math.max(...heights)).toBeGreaterThan(2);
    const outside = z === -539.1 ? [x + 1, z] as const : [x, z + 1] as const;
    expect(stanleyWalls.some((ring) => isInsideRing(ring, ...outside))).toBe(false);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of buildStanleyLobby().values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("leaves the lobby out of the plain block of the building", () => {
    expect(isInsideRing(hall?.ring ?? [], 25.2, -518)).toBe(false);
    expect(isInsideRing(hall?.ring ?? [], 23, -560)).toBe(true);
  });

  it("lets a walker climb from the pavement to the doors without meeting a wall", () => {
    const [foot, landing, door] = stanleyDecks[0]?.points ?? [];
    expect((landing?.y ?? 0) - (foot?.y ?? 0)).toBeCloseTo(2.3, 1);
    for (const point of [foot, landing, door]) expect(stanleyWalls.some((ring) => isInsideRing(ring, point?.x ?? 0, point?.z ?? 0))).toBe(false);
  });
});
