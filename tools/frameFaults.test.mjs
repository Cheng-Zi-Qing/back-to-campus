import { describe, expect, it } from "vitest";
import { frameFaults, heaviest } from "./frameFaults.mjs";

const view = (place, triangles, calls = 100) => ({ place, triangles, calls });

describe("the time of one picture", () => {
  it("passes while every view leaves room for 60 pictures a second", () => {
    expect(frameFaults([{ place: "Mall", time: "day", milliseconds: 12 }])).toEqual([]);
  });

  it("names the view, the time of day and the milliseconds of a slow one", () => {
    const [fault] = frameFaults([{ place: "Mall", time: "day", milliseconds: 12 }, { place: "Arena", time: "sunset", milliseconds: 21.4 }]);
    expect(fault).toContain("Arena");
    expect(fault).toContain("sunset");
    expect(fault).toContain("21.4");
  });

  it("measures the views with the most triangles and those with the most objects, one of each place", () => {
    const views = [view("a", 9), view("a", 8), view("b", 7), view("c", 1, 900), view("d", 2)];
    expect(heaviest(views, 4).map(({ place }) => place).toSorted()).toEqual(["a", "b", "c", "d"]);
    expect(heaviest(views, 2).map(({ place }) => place)).toEqual(["a", "c"]);
  });
});
