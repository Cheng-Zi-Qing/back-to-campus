import { describe, expect, it } from "vitest";
import { windFaults } from "./windFaults.mjs";

const lull = { breeze: 0, decibels: -60, hissShare: 0.01 };

describe("faults of the sound of the wind", () => {
  it("passes the breeze the user accepted", () => {
    expect(windFaults([lull, { breeze: 1, decibels: -46, hissShare: 0.4 }])).toEqual([]);
  });

  it("reports a loud, bursting, hissing gust", () => {
    const faults = windFaults([lull, { breeze: 1, decibels: -30, hissShare: 0.7 }]);
    expect(faults.map((fault) => fault.slice(0, 11))).toEqual(["the wind is", "gusts burst", "the wind hi"]);
  });
});
