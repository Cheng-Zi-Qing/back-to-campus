import { describe, expect, it } from "vitest";
import { areaOfPlace } from "./placeArea.mjs";
import { fieldFaults, guessedOpenings, marginFaults, uncheckedPlaces } from "./proportionFaults.mjs";

const golden = { name: "Stadium", sport: "football", center: [0, 0] };
const drawn = { center: { x: 0.3, z: 0 }, wide: 48.77, long: 109.73 };

describe("proportions of a sports field", () => {
  it("accepts a field of standard size where it was seen", () => expect(fieldFaults(golden, drawn)).toEqual([]));
  it("reports a field in the wrong place", () => expect(fieldFaults(golden, { ...drawn, center: { x: 3.2, z: 0 } })).toEqual(["Stadium: the field lies 3.2 m from where it was seen"]));
  it("reports a field of the wrong size, or none", () => {
    expect(fieldFaults(golden, { ...drawn, wide: 60 })).toHaveLength(1);
    expect(fieldFaults(golden, undefined)).toHaveLength(1);
  });
  it("reports a strip beside the field that is wider or narrower than the scan", () => {
    const margins = [{ side: "west", scanned: 8, modelled: 11 }, { side: "east", scanned: 6, modelled: 5.5 }, { side: "north", scanned: null, modelled: 3 }];
    expect(marginFaults("Stadium", margins)).toEqual(["Stadium: west of the field there are 11.0 m up to the stand, really 8.0 m"]);
  });
});

describe("nothing made by hand escapes the checks", () => {
  const places = [{ id: "a", name: "A", detail: "crafted" }, { id: "b", name: "B", detail: "crafted", madeBeforeChecklists: true }, { id: "c", name: "C", detail: "measured" }];
  it("reports places without a score or a checklist, exempted ones too", () => {
    expect(uncheckedPlaces(places, { scored: new Set(["b"]), checklists: new Set(["a"]) })).toEqual(["A: made by hand but never compared with the laser scan", "B: made by hand without a checklist, before the rule existed"]);
  });
  it("finds the area of a landmark made of several buildings", () => {
    const buildings = [{ id: 2, ring: [[0, 0], [10, 5]] }, { id: 3, ring: [[20, -5], [30, 0]] }, { id: 4, ring: [[99, 99]] }];
    expect(areaOfPlace({ osm: { id: 1 }, madeOf: [2, 3] }, buildings, 1)).toEqual({ west: -1, east: 31, north: -6, south: 6 });
    expect(areaOfPlace({ osm: { id: 1 } }, buildings, 1)).toBeUndefined();
  });
  it("counts guessed doors and windows, not other guesses", () => {
    expect(guessedOpenings([{ part: "Brick wall, windows and three entrances", state: "guessed" }, { part: "Scoreboard in the architrave", state: "guessed" }, { part: "Window", state: "done" }])).toHaveLength(1);
  });
});
