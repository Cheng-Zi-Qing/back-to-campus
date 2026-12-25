import { describe, expect, it } from "vitest";
import { floodlitFaults } from "./floodlitFaults.mjs";

const lit = { field: [{ name: "turf", light: 0.2 }, { name: "stand", light: 0.12 }], outside: [{ name: "lawn", light: 0.03 }] };

describe("a stadium under its floodlights", () => {
  it("passes when field and stands are bright and the surroundings stay dark", () => {
    expect(floodlitFaults(lit)).toEqual([]);
  });

  it("names every place that is too dark", () => {
    const faults = floodlitFaults({ ...lit, field: [{ name: "turf", light: 0.02 }, { name: "stand", light: 0.12 }] });
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch("turf");
  });

  it("reports light that leaks out of the stadium", () => {
    expect(floodlitFaults({ ...lit, outside: [{ name: "lawn", light: 0.15 }] })[0]).toMatch("lawn");
  });
});
