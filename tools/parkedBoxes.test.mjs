import { describe, expect, it } from "vitest";
import { parkedBoxes } from "./parkedBoxes.mjs";

const box = (high) => ({ ring: [[0, 0], [5, 0], [5, 2], [0, 2]], base: 10, top: 10 + high });
const ramp = (roofBoxes) => ({ id: 7, name: "North Ramp", type: "ramp", isLandmark: false, roofBoxes });

describe("cars taken for rooms on a parking deck", () => {
  it("names a box too low for a door", () => {
    expect(parkedBoxes([ramp([box(1.5), box(3)])])).toEqual([{ building: "North Ramp", x: 2.5, z: 1, high: 1.5, area: 10 }]);
  });

  it("leaves machines on other roofs and buildings made by hand alone", () => {
    expect(parkedBoxes([{ ...ramp([box(1.5)]), type: "campus" }, { ...ramp([box(1.5)]), isLandmark: true }])).toEqual([]);
  });
});
