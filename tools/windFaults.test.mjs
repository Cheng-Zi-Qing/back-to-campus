import { describe, expect, it } from "vitest";
import { directionFaults, windFaults } from "./windFaults.mjs";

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

describe("one wind", () => {
  const moved = (toward) => ({ what: "waves", toward });

  it("passes things that move roughly the same way, also across north", () => {
    expect(directionFaults({ ground: [moved(0.2), moved(-0.3 + Math.PI * 2)], clouds: [moved(1.4)], cloudsTurnBack: false }, 0)).toEqual([]);
  });

  it("reports waves and clouds against the wind", () => {
    const found = directionFaults({ ground: [moved(Math.PI)], clouds: [moved(2)], cloudsTurnBack: true }, 0);
    expect(found).toHaveLength(3);
    expect(found[0]).toMatch("180°");
  });
});
