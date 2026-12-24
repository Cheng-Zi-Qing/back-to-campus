import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createRandomStreams } from "./random";

const take = (random: () => number, count: number): number[] => Array.from({ length: count }, random);

describe("random streams", () => {
  it("gives a name the same numbers however much the other streams were used", async () => {
    await fc.assert(fc.property(fc.integer(), fc.nat(50), fc.string(), (seed, drawnElsewhere, name) => {
      const quiet = createRandomStreams(seed);
      const busy = createRandomStreams(seed);
      take(busy(`${name} neighbour`), drawnElsewhere);
      expect(take(busy(name), 5)).toEqual(take(quiet(name), 5));
    }));
  });

  it("gives different names and different seeds different numbers", () => {
    const streams = createRandomStreams(7);
    expect(take(streams("trees"), 5)).not.toEqual(take(streams("grass"), 5));
    expect(take(streams("trees"), 5)).not.toEqual(take(createRandomStreams(8)("trees"), 5));
  });

  it("spreads neighbouring places evenly", () => {
    const streams = createRandomStreams(7);
    const firsts = Array.from({ length: 2000 }, (_, index) => streams(`tree ${index},0`)());
    const quarters = [0, 1, 2, 3].map((quarter) => firsts.filter((value) => Math.floor(value * 4) === quarter).length);
    for (const count of quarters) expect(Math.abs(count - 500)).toBeLessThan(90);
  });
});
