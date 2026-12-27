import { describe, expect, it } from "vitest";
import { brokenAmong, builtOrSkipped, inSets, isCalled } from "./craftedParts.mjs";

const fail = () => {
  throw new Error("addPlainWall is not defined");
};

describe("builtOrSkipped", () => {
  it("hands over the parts of a building", () => {
    const parts = new Map();
    expect(builtOrSkipped("hall.ts buildHall", () => parts, {})).toEqual({ name: "hall.ts buildHall", parts });
  });

  it("calls a building that needs nothing and still fails broken", () => {
    const broken = builtOrSkipped("hall.ts buildHall", () => fail(), {});
    expect(broken).toMatchObject({ isBroken: true, skipped: "hall.ts buildHall: addPlainWall is not defined" });
    expect(brokenAmong([broken, { name: "shed" }])).toEqual([broken]);
  });

  it("takes apart a building that comes in several sets, so that none is passed over", () => {
    const [first, second] = [new Map(), new Map()];
    expect(inSets({ name: "hall.ts buildHall", parts: [first, second] })).toEqual([{ name: "hall.ts buildHall 1", parts: first }, { name: "hall.ts buildHall 2", parts: second }]);
    expect(inSets({ name: "shed", parts: first })).toEqual([{ name: "shed", parts: first }]);
  });

  it("calls parts that are not a set of materials broken", () => {
    expect(brokenAmong(inSets({ name: "odd", parts: 7 }))).toHaveLength(1);
  });

  it("hands a builder the ground and the outlines of the map", () => {
    const parts = new Map();
    const ground = { heightAt: () => 0, buildings: [{ id: 1 }] };
    expect(builtOrSkipped("halls", (heightAt, buildings) => (heightAt === ground.heightAt && buildings === ground.buildings ? parts : undefined), ground)).toEqual({ name: "halls", parts });
  });

  it("only skips a builder that asks for something the check does not know", () => {
    expect(brokenAmong([builtOrSkipped("roofs.ts buildRoofs", (buildingId) => fail(buildingId), {})])).toEqual([]);
  });
});

describe("isCalled", () => {
  it.each([["indoor-track", true], ["indoorTrack", true], ["buildIndoor", true], ["", true], ["indoor-pool", false], ["--", false]])("finds a building by its place id or a part of its file name: %s", (wanted, expected) => {
    expect(isCalled("indoorTrack.ts buildIndoorTrack", wanted)).toBe(expected);
  });
});
