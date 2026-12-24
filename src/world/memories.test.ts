import { describe, expect, it } from "vitest";
import type { Place } from "./mapPackage";
import { withMemories } from "./memories";

const hall: Place = { id: "hall", name: "Hall", note: "red brick", detail: "crafted", x: 1, z: 2, heading: 0, pitch: 0 };
const library: Place = { ...hall, id: "library", name: "Library" };

describe("private memories", () => {
  it("changes nothing for someone without any", () => {
    expect(withMemories([hall, library], [])).toEqual([hall, library]);
  });

  it("stands where the person remembers standing", () => {
    expect(withMemories([hall, library], [{ id: "library", x: 9, z: 8, heading: 1, pitch: 0.1 }])).toEqual([hall, { ...library, x: 9, z: 8, heading: 1, pitch: 0.1 }]);
  });

  it("adds spots that are not landmarks and keeps the first place first", () => {
    const hill = { id: "hill", name: "Hill", note: "steep", x: 3, z: 4, heading: 0, pitch: 0 };
    expect(withMemories([hall], [hill])).toEqual([hall, { ...hill, detail: "measured" }]);
  });

  it("ignores a note about a landmark that gives no spot", () => {
    expect(withMemories([hall], [{ id: "hall", note: "lived here" }])).toEqual([hall]);
  });
});
