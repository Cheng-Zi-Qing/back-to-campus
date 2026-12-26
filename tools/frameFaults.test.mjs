import { describe, expect, it } from "vitest";
import { frameFaults, heaviest, middleOne, spreadOut } from "./frameFaults.mjs";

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

  it("takes the view in the middle as the usual one", () => {
    expect(middleOne([{ triangles: 9 }, { triangles: 1 }, { triangles: 4 }])).toEqual({ triangles: 4 });
  });

  it("stands only once where several named places lie close together", () => {
    const places = [{ name: "a", x: 0, z: 0 }, { name: "b", x: 50, z: 0 }, { name: "c", x: 300, z: 0 }];
    expect(spreadOut(places, 100).map(({ name }) => name)).toEqual(["a", "c"]);
  });

  it("measures the views with the most triangles and those with the most objects, one of each place", () => {
    const views = [view("a", 9), view("a", 8), view("b", 7), view("c", 1, 900), view("d", 2)];
    expect(heaviest(views, 4).map(({ place }) => place).toSorted()).toEqual(["a", "b", "c", "d"]);
    expect(heaviest(views, 2).map(({ place }) => place)).toEqual(["a", "c"]);
  });
});
