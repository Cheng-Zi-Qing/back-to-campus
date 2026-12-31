import { describe, expect, it } from "vitest";
import { indoorFaults } from "./craftedPlan.mjs";

const cells = (...bytes) => ({ bytes: Uint8Array.from(bytes) });

describe("what the first view knows of the crafted buildings", () => {
  it("agrees with the whole campus on what is indoors", () => {
    expect(indoorFaults(cells(0, 255, 255), cells(0, 255, 255))).toEqual([]);
    expect(indoorFaults(cells(0, 255, 255), cells(255, 0, 255))[0]).toContain("2 square meters");
  });
});
