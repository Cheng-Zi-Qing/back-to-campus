import { describe, expect, it } from "vitest";
import { sightOf } from "./sightList.mjs";

describe("a camera spot in the air", () => {
  it("reads the place, the compass, the tilt and the width of view", () => {
    expect(sightOf("tower=-936,38,-6,215,-25,45")).toEqual({ name: "tower", eye: [-936, 38, -6], compass: 215, pitch: -25, fov: 45 });
  });

  it("looks level with the usual width when only the compass is given", () => {
    expect(sightOf("gate=1,2,3,90")).toEqual({ name: "gate", eye: [1, 2, 3], compass: 90, pitch: 0, fov: 55 });
  });

  it.each(["gate", "gate=1,2,3", "gate=1,2,x,90", "gate=1,,3,90", "../gate=1,2,3,90"])("refuses %s", (words) => {
    expect(() => sightOf(words)).toThrow("name=x,y,z,compass");
  });
});
