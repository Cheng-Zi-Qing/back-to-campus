import { describe, expect, it } from "vitest";
import { darkWalls, facadeFault, wallViews } from "./facadeFaults.mjs";

const box = { ring: [[0, 0], [20, 0], [20, 10], [0, 10]], ground: 2, eaves: 12 };

describe("walls that cannot be made out at sunset", () => {
  it.each([["one way around", box.ring], ["the other way around", box.ring.toReversed()]])("stands outside every side of a building drawn %s", (_, ring) => {
    const eyes = Object.fromEntries(wallViews({ ...box, ring }).map(({ side, eye }) => [side, eye]));
    expect(eyes).toEqual({ north: [10, 7, -7], east: [27, 7, 5], south: [10, 7, 17], west: [-7, 7, 5] });
  });

  it("leaves out walls too short to look at", () => {
    expect(wallViews({ ...box, ring: [[0, 0], [20, 0], [20, 3], [0, 3]] }).map(({ side }) => side).toSorted()).toEqual(["north", "south"]);
  });

  it("names the darkest wall first and reports when too many are dark", () => {
    const walls = [{ name: "stone", light: 0.1 }, { name: "brick", light: 0.013 }, { name: "slate", light: 0.01 }];
    expect(darkWalls(walls).map(({ name }) => name)).toEqual(["slate", "brick"]);
    expect(facadeFault(walls)).toMatch("67% of the walls");
    expect(facadeFault(walls.slice(0, 1))).toBeUndefined();
  });
});
