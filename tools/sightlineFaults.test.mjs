import { describe, expect, it } from "vitest";
import { brokenViews, sightlineFaults } from "./sightlineFaults.mjs";

const view = { name: "front", month: "2024-06", solvedFrom: "two scanned towers", sight: { eye: [0, 3, 0], compass: 270, pitch: 0, fov: 90, size: [200, 200] }, lines: [{ row: 5, edges: [{ pixel: 50, what: "south pier" }] }] };

describe("sightlineFaults", () => {
  it("accepts an edge of ours beside the one in the photo", () => {
    expect(sightlineFaults(view, [[{ at: 51, distance: 20 }]])).toEqual([]);
  });

  it("says how many meters the nearest edge is off", () => {
    expect(sightlineFaults(view, [[{ at: 60, distance: 20 }]])).toEqual(["south pier: our nearest edge is 2.00 m away (photo 50, ours 60)"]);
  });

  it("reports a line on which nothing of ours was drawn", () => {
    expect(sightlineFaults(view, [[]])).toHaveLength(1);
  });
});

describe("brokenViews", () => {
  it("asks for the month and for the points the camera was solved from", () => {
    expect(brokenViews([view, { ...view, month: "", solvedFrom: "" }])).toHaveLength(2);
  });
});
