import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildStanleyLobby, stanleyDecks, STANLEY_HALL_ID, stanleyWalls } from "./stanleyHall";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const hall = buildings.find(({ id }) => id === STANLEY_HALL_ID);

describe("Stanley Residence Hall lobby", () => {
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
