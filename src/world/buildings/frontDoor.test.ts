import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../mapPackage";
import { isInsideRing } from "../rings";
import { frontDoorOf } from "./frontDoor";

const map = JSON.parse(rawMap) as MapSummary;
const named = map.buildings.filter(({ isUniversity, name }) => isUniversity && name !== null);
const doors = named.map((building) => ({ building, door: frontDoorOf(building, () => 0) }));

describe("the front door to arrive at", () => {
  it("is known for every named university building", () => {
    expect(doors.filter(({ door }) => door === undefined).map(({ building }) => building.name)).toEqual([]);
  });

  it("is on the wall and faces away from the building", () => {
    const inward = doors.filter(({ building, door }) => door !== undefined && isInsideRing(building.ring, door.x + door.facing[0], door.z + door.facing[1]));
    expect(inward.map(({ building }) => building.name)).toEqual([]);
  });
});
