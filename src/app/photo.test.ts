import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { photoName } from "./photo";

const TAKEN = new Date(2026, 11, 4, 9, 5, 7);

describe("the name of a photo", () => {
  it("says which school, where and when", () => {
    expect(photoName({ school: "University of Iowa", place: "Old Capitol", takenAt: TAKEN })).toBe("university-of-iowa_old-capitol_2026-12-04_09-05-07.png");
  });

  it("leaves the place out where nothing is near", () => {
    expect(photoName({ school: "University of Iowa", place: "", takenAt: TAKEN })).toBe("university-of-iowa_2026-12-04_09-05-07.png");
  });

  it("is safe to save whatever the building is called", async () => {
    await fc.assert(fc.property(fc.string(), (place) => {
      expect(photoName({ school: "University of Iowa", place, takenAt: TAKEN })).toMatch(/^[a-z0-9_-]+\.png$/);
    }));
  });
});
