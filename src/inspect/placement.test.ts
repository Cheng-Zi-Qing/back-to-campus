import { describe, expect, it } from "vitest";
import type { Deck } from "../world/bridges";
import { buried, deckFaults, swallowed, swallowedPlants, footOf } from "./placement";

const flatGround: Parameters<typeof deckFaults>[1] = { groundAt: () => 0, surfaceAt: () => 0, isBlocked: () => false };
const ramp = (from: number, to: number): Deck => ({ kind: "path", width: 2, points: [{ x: 0, y: from, z: 0 }, { x: 10, y: to, z: 0 }] });
const kindsOf = (decks: readonly Deck[], surfaces = flatGround): string[] => deckFaults(decks, surfaces).map(({ kind }) => kind);

describe("placement faults", () => {
  it("finds the end of a ramp that never comes down", () => {
    expect(deckFaults([ramp(0.1, 1.8)], flatGround)).toEqual([{ x: 10, z: 0, kind: "ends in the air", detail: "1.8 m above what comes next" }]);
  });

  it("accepts a ramp that lands, and one that stops at a wall", () => {
    expect(kindsOf([ramp(0.1, 0.1)])).toEqual([]);
    expect(kindsOf([ramp(0.1, 1.8)], { ...flatGround, isBlocked: (x) => x > 10.4 && x < 10.8 })).toEqual([]);
  });

  it("looks right behind the end of a floor, which ends square", () => {
    const hall: Deck = { ...ramp(3, 3), width: 20 };
    const nextRoom = { ...flatGround, surfaceAt: (x: number) => (x > -2 && x < 12 ? 3 : 0) };
    expect(kindsOf([hall], nextRoom)).toEqual(["ends in the air", "ends in the air"]);
    expect(kindsOf([{ ...hall, isFloor: true }], nextRoom)).toEqual([]);
    expect(kindsOf([{ ...hall, isFloor: true }])).toEqual(["ends in the air", "ends in the air"]);
  });

  it("finds ground that rises through a floor", () => {
    expect(kindsOf([ramp(0.1, 0.1)], { ...flatGround, groundAt: (x) => (x > 5 ? 0.6 : 0) })).toEqual(["ground pokes through"]);
  });

  it("finds a lamp buried under a terrace, but not one below a high bridge", () => {
    const terrace = { groundAt: () => 0, surfaceAt: (x: number, _z: number, fromY: number) => (x < 5 && fromY > 1.6 ? 2.6 : x > 20 && fromY > 5 ? 6 : 0) };
    expect(buried("lamp", [{ x: 2, z: 0 }, { x: 10, z: 0 }, { x: 25, z: 0 }], terrace)).toEqual([{ x: 2, z: 0, kind: "buried under a floor", detail: "lamp" }]);
  });

  it("finds a tree standing inside a building", () => {
    const wall = [[0, 0], [4, 0], [4, 4], [0, 4]] as const;
    expect(swallowed("tree", [{ x: 2, z: 2 }, { x: 9, z: 2 }], [wall])).toEqual([{ x: 2, z: 2, kind: "stands inside a wall", detail: "tree" }]);
  });

  it("lets a shrub stand in a planter, but not in a building, and a tree in neither", () => {
    const planter = [[0, 0], [4, 0], [4, 4], [0, 4]] as const;
    const building = [[10, 0], [14, 0], [14, 4], [10, 4]] as const;
    const plants = (["shrub", "oak"] as const).flatMap((species) => [{ x: 2, z: 2, species }, { x: 12, z: 2, species }]);
    const found = swallowedPlants(plants, { walls: [planter, building], buildings: [building] });
    expect(found.map(({ x, detail }) => `${detail} ${x}`)).toEqual(["shrub 12", "tree 2", "tree 12"]);
  });

  it("accepts a shrub under an upper floor that reaches out over the walls", () => {
    const [outline, walls] = [[[0, 0], [10, 0], [10, 10], [0, 10]], [[0, 0], [7, 0], [7, 10], [0, 10]]] as const;
    const shrubAt = (x: number) => ({ x, z: 5, species: "shrub" });
    const found = swallowedPlants([shrubAt(9), shrubAt(3)], { walls: [walls], buildings: [outline] });
    expect(found.map(({ x }) => x)).toEqual([3]);
  });
});

describe("where a tree or a sign has its foot", () => {
  const level = (height: number) => ({ heightAt: () => height });
  const isBuried = (foot: number, surface: number): boolean => buried("tree", [{ x: 0, z: 0 }], { groundAt: () => foot, surfaceAt: () => surface }).length > 0;

  it("is on the ground one sees where the finer map lies lower on a steep bank", () => {
    expect(isBuried(footOf(level(1), level(1.5))(0, 0), 1.5)).toBe(false);
  });

  it("is on the earth filled in behind a wall", () => {
    expect(isBuried(footOf(level(3), level(2.4))(0, 0), 3)).toBe(false);
  });

  it("is still under a floor that lies above both", () => {
    expect(isBuried(footOf(level(1), level(1.5))(0, 0), 2.5)).toBe(true);
  });
});
