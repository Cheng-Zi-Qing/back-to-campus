import { describe, expect, it } from "vitest";
import { BoxGeometry } from "three";
import { aboveGround, isBuried, misplacedSight, pictureSize, roofAbove, sightOf, spotsOf } from "./sightList.mjs";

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

describe("a camera that would see nothing useful", () => {
  const house = { name: "Hall", type: "campus", ring: [[0, 0], [10, 0], [10, 10], [0, 10]], eaves: 12, tiers: [{ ring: [[0, 0], [4, 0], [4, 10], [0, 10]], top: 20 }] };
  const campus = { groundAt: () => 5, buildings: [house] };
  const at = (eye) => misplacedSight({ eye }, campus);

  it("names the building it stands in, up to the roof above that spot", () => {
    expect(at([8, 9, 5])).toBe("inside Hall");
    expect(at([2, 18, 5])).toBe("inside Hall");
    expect(at([8, 13, 5])).toBeUndefined();
  });

  it("says when it is under the ground", () => {
    expect(at([30, 4, 5])).toBe("under the ground, which lies at 5.0");
    expect(at([30, 6.6, 5])).toBeUndefined();
  });
});

describe("a sight that looks at a spot", () => {
  it("finds the compass and the pitch by itself, east of north positive", () => {
    expect(sightOf("a=0,10,0@10,0,0")).toEqual({ name: "a", eye: [0, 10, 0], compass: 90, pitch: -45, fov: 55 });
    expect(sightOf("a=0,0,0@0,0,-5,30")).toEqual({ name: "a", eye: [0, 0, 0], compass: 0, pitch: 0, fov: 30 });
    expect(sightOf("a=0,0,0@-5,0,0").compass).toBe(270);
  });

  it("refuses a spot without three numbers", () => {
    expect(() => sightOf("a=0,0,0@5,1")).toThrow("cannot read");
    expect(() => sightOf("a=0,0@5,1,2")).toThrow("cannot read");
  });
});

describe("heights above the ground", () => {
  const groundAt = (x, z) => x + z;

  it("turns +h into the height of the ground there and h more, for the eye and the spot", () => {
    expect(aboveGround("a=10,+2,5@20,+1.5,1", groundAt)).toBe("a=10,17,5@20,22.5,1");
    expect(aboveGround("gate=-4,+2,1,90,10", groundAt)).toBe("gate=-4,-1,1,90,10");
  });

  it("leaves absolute heights alone", () => {
    expect(aboveGround("a=10,-2,5@20,1.5,1", groundAt)).toBe("a=10,-2,5@20,1.5,1");
  });

  it("knows a buried camera from one inside a building", () => {
    expect(isBuried({ eye: [30, 4, 5] }, () => 5)).toBe(true);
    expect(isBuried({ eye: [30, 5.5, 5] }, () => 5)).toBe(false);
  });
});

describe("the size of the pictures", () => {
  it("is taken from the command and leaves the spots alone", () => {
    const words = ["gate=1,2,3,90", "size=1310x772"];
    expect(pictureSize(words)).toEqual({ width: 1310, height: 772 });
    expect(spotsOf(words)).toEqual(["gate=1,2,3,90"]);
  });

  it("is 1200 by 800 when nothing is said", () => {
    expect(pictureSize(["gate=1,2,3,90"])).toEqual({ width: 1200, height: 800 });
  });

  it("refuses a size it cannot read, or two of them", () => {
    expect(() => pictureSize(["size=big"])).toThrow("size=1310x772");
    expect(() => pictureSize(["size=10x10", "size=20x20"])).toThrow("write one");
  });
});

describe("a camera that got into a building made by hand", () => {
  const slab = (bottom, top) => new BoxGeometry(10, top - bottom, 10).translate(0, (bottom + top) / 2, 0);
  const hall = { name: "carverPavilion.ts buildCarverPavilion", parts: new Map([["concrete", slab(12, 13)]]) };
  const at = (eye, buildings = []) => roofAbove({ eye }, { built: [hall], buildings });

  it("names the building and how far its roof or overhang is above the eye", () => {
    expect(at([1, 8, 1])).toBe("in or under Carver Pavilion, which is 4.0 m above it");
  });

  it("uses the name on the map when the eye is inside an outline", () => {
    const mapped = { name: "Roy J. Carver Pavilion", ring: [[-5, -5], [5, -5], [5, 5], [-5, 5]] };
    expect(at([1, 8, 1], [mapped])).toBe("in or under Roy J. Carver Pavilion, which is 4.0 m above it");
  });

  it("says nothing beside a building, above it, or below something not built", () => {
    expect(at([6, 8, 1])).toBeUndefined();
    expect(at([1, 14, 1])).toBeUndefined();
    expect(roofAbove({ eye: [1, 8, 1] }, { built: [{ name: "x", skipped: "x" }], buildings: [] })).toBeUndefined();
  });
});
