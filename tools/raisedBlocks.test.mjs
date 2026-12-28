import { describe, expect, it } from "vitest";
import { wallsOnTheGround, wallsReaching } from "./raisedBlocks.mjs";

const square = (at) => [[at, 0], [at + 1, 0], [at + 1, 1], [at, 1]];
const [wall, railing, storey] = [square(0), square(4), square(8)];

describe("walls one meets on the ground", () => {
  it("leaves out the storey of a building that stands on piers", () => {
    const rails = [{ ring: railing, level: 5.2 }, { ring: storey, level: 9.8 }];
    expect(wallsOnTheGround([wall, railing, storey], { rails, heightAt: () => 5 })).toEqual([wall, railing]);
  });
});

describe("walls one meets at a height", () => {
  const rails = [{ ring: railing, level: 5 }];

  it("leaves out a railing whose top is below the feet", () => {
    expect(wallsReaching([wall, railing], { rails, height: 8 })).toEqual([wall]);
  });

  it("keeps a railing one runs into", () => {
    expect(wallsReaching([wall, railing], { rails, height: 5.5 })).toEqual([wall, railing]);
  });

  it("keeps the wall of a building at every height", () => {
    expect(wallsReaching([wall], { rails, height: 50 })).toEqual([wall]);
  });
});
