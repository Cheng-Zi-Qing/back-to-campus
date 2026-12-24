import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { SURFACES } from "./catalog";
import { linearGain } from "./matchColor";

const channel = fc.integer({ min: 1, max: 255 });

describe("linearGain", () => {
  it("leaves a surface alone when it already matches", async () => {
    await fc.assert(fc.property(channel, channel, channel, (r, g, b) => linearGain([r, g, b], [r, g, b]).every((gain) => Math.abs(gain - 1) < 1e-9)));
  });

  it("brightens when the target is brighter and darkens when it is darker", () => {
    expect(linearGain([100, 100, 100], [150, 100, 50]).map((gain) => Math.sign(gain - 1))).toEqual([1, 0, -1]);
  });

  it("keeps every catalog surface within a believable correction", () => {
    for (const { averageColor, targetColor } of Object.values(SURFACES)) {
      for (const gain of linearGain(averageColor, targetColor)) expect(gain).toBeLessThan(4);
    }
  });
});
