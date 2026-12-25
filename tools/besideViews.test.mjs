import { describe, expect, it } from "vitest";
import { besidePairs, photoName } from "./besideViews.mjs";

const view = { place: "gilmore", name: "South front, from Jefferson St", month: "2025-08", streetView: "41.66,-91.53 heading 0", sight: { eye: [1, 2, 3], compass: 0, pitch: 5, fov: 60, size: [1512, 781] } };

describe("pictures side by side from one camera", () => {
  it("names the photo after the view", () => {
    expect(photoName(view)).toBe("south-front-from-jefferson-st");
  });

  it("pairs each view of the place with its photo, whatever the kind of file", () => {
    const pairs = besidePairs([view, { ...view, place: "calvin" }], { placeId: "gilmore", files: ["south-front-from-jefferson-st.jpg", "other.png"] });
    expect(pairs).toEqual([{ view, name: "south-front-from-jefferson-st", photo: "south-front-from-jefferson-st.jpg" }]);
  });

  it("keeps a view without a photo", () => {
    expect(besidePairs([view], { placeId: "gilmore", files: [] })[0]?.photo).toBeUndefined();
  });
});
