import { describe, expect, it } from "vitest";
import { shadowFaults } from "./shadowFaults.mjs";

const view = (late) => ({ place: "Old Capitol", time: "day", meters: 150, late });

describe("shadows that are there before one arrives", () => {
  it("passes when next to nothing changes", () => {
    expect(shadowFaults([view(0.002)])).toEqual([]);
  });

  it("reports shadows that come late", () => {
    expect(shadowFaults([view(0.002), view(0.08)])).toHaveLength(1);
  });

  it("does not believe pictures that never change", () => {
    expect(shadowFaults([view(0), view(0)])).toHaveLength(1);
  });

  it("does not pass without views or without a number", () => {
    expect(shadowFaults([])).toHaveLength(1);
    expect(shadowFaults([view(Number.NaN)])).toHaveLength(1);
  });
});
