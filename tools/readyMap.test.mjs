import { describe, expect, it } from "vitest";
import { nextStep } from "./readyMap.mjs";

const newcomer = { hasMap: false, hasSources: false, hasReadyMap: true, wantsRebuild: false };

describe("how a school gets its map", () => {
  it("fetches the ready map on a new computer", () => {
    expect(nextStep(newcomer)).toBe("fetch ready map");
  });

  it("does nothing the second time", () => {
    expect(nextStep({ ...newcomer, hasMap: true })).toBe("already here");
  });

  it("builds from the source data when asked, when it is on this computer, or when nobody shared a map", () => {
    expect(nextStep({ ...newcomer, wantsRebuild: true })).toBe("build");
    expect(nextStep({ ...newcomer, hasMap: true, hasSources: true })).toBe("build");
    expect(nextStep({ ...newcomer, hasReadyMap: false })).toBe("build");
  });
});
