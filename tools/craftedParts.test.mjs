import { describe, expect, it } from "vitest";
import { brokenAmong, builtOrSkipped } from "./craftedParts.mjs";

const fail = () => {
  throw new Error("addPlainWall is not defined");
};

describe("builtOrSkipped", () => {
  it("hands over the parts of a building", () => {
    const parts = new Map();
    expect(builtOrSkipped("hall.ts buildHall", () => parts, undefined)).toEqual({ name: "hall.ts buildHall", parts });
  });

  it("calls a building that needs nothing and still fails broken", () => {
    const broken = builtOrSkipped("hall.ts buildHall", () => fail(), undefined);
    expect(broken).toMatchObject({ isBroken: true, skipped: "hall.ts buildHall: addPlainWall is not defined" });
    expect(brokenAmong([broken, { name: "shed" }])).toEqual([broken]);
  });

  it("only skips a builder that asks for something the check does not know", () => {
    expect(brokenAmong([builtOrSkipped("roofs.ts buildRoofs", (buildingId) => fail(buildingId), undefined)])).toEqual([]);
  });
});
