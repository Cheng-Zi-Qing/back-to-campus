import { describe, expect, it } from "vitest";
import { wallsOnTheGround } from "./raisedBlocks.mjs";

const square = (at) => [[at, 0], [at + 1, 0], [at + 1, 1], [at, 1]];
const [wall, railing, storey] = [square(0), square(4), square(8)];

describe("walls one meets on the ground", () => {
  it("leaves out the storey of a building that stands on piers", () => {
    const rails = [{ ring: railing, level: 5.2 }, { ring: storey, level: 9.8 }];
    expect(wallsOnTheGround([wall, railing, storey], { rails, heightAt: () => 5 })).toEqual([wall, railing]);
  });
});
