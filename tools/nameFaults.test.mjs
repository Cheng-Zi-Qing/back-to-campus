import { describe, expect, it } from "vitest";
import { borrowedNames, unsourcedNames } from "./nameFaults.mjs";

describe("faults of the names shown", () => {
  it("reports a building named to someone standing far from it", () => {
    const labels = [{ x: 76, z: 0, name: "Macbride Hall", metersToBuilding: 38, isInGround: false }, { x: 20, z: 0, name: "Old Capitol", metersToBuilding: 4, isInGround: false }];
    expect(borrowedNames(labels)).toMatchObject([{ name: "Macbride Hall", spots: 1 }]);
  });

  it("passes the name of the ground someone stands on, and no name at all", () => {
    expect(borrowedNames([{ x: 0, z: 0, name: "The Green", metersToBuilding: 90, isInGround: true }, { x: 0, z: 0, name: undefined, metersToBuilding: 90, isInGround: false }])).toEqual([]);
  });

  it("reports a place name that no public map or source knows", () => {
    const places = [{ name: "Art Hall" }, { name: "My Lawn" }, { name: "Old Gate", nameSource: "https://example.edu" }];
    expect(unsourcedNames(places, { known: new Set(["Art Hall"]) })).toEqual(["My Lawn"]);
  });
});
