import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { schoolViews } from "./schoolViews.mjs";

const place = { id: "hall", x: 10, z: 20, heading: 1.5, pitch: 0.05 };

describe("the views every school is checked from", () => {
  it("look ahead, behind, up and at the second place", () => {
    const views = schoolViews([place, { ...place, id: "lawn", x: 40 }]);
    expect(views.map(({ name }) => name)).toEqual(["hall", "hall-behind", "hall-up", "lawn"]);
    expect(Number(views[2].pose.split(",")[3])).toBeGreaterThan(0.5);
  });

  it("turn exactly around to see the side away from the sun", async () => {
    await fc.assert(fc.asyncProperty(fc.double({ min: -7, max: 7, noNaN: true }), async (heading) => {
      const [ahead, behind] = schoolViews([{ ...place, heading }]).map(({ pose }) => Number(pose.split(",")[2]));
      expect(Math.cos(ahead - behind)).toBeCloseTo(-1);
    }));
  });

  it("ask for views when the school has no place yet", () => {
    expect(() => schoolViews([])).toThrow("name=x,z,heading,pitch");
  });
});
