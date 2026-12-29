import { describe, expect, it } from "vitest";
import { crownFaults, crownOf } from "./crownFaults.mjs";
import { patchIn } from "./stoneFaults.mjs";

const SIZE = { width: 60, height: 60 };
const crownWith = (colorAt) => crownOf(patchIn(Uint8ClampedArray.from({ length: SIZE.width * SIZE.height * 4 }, (_, index) => {
  const pixel = Math.floor(index / 4);
  return index % 4 === 3 ? 255 : colorAt(pixel % SIZE.width, Math.floor(pixel / SIZE.width))[index % 4];
}), SIZE, [0, 0, 100, 100]));
const isLeafLit = (x, y) => (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0;
const real = (x, y) => (x < 30 ? [150, 160, 60] : [50, 95, 50]).map((part) => part * (isLeafLit(x, y) ? 1 : 0.6));
const photo = crownWith(real);
const crownsWith = (ours) => Array.from({ length: 8 }, () => ({ place: "hall", view: "front", light: "sunny", photo, ours }));

describe("crowns beside photos", () => {
  it("accepts a crown like the one in the photo", () => {
    expect(crownFaults(crownsWith(photo))).toEqual([]);
  });

  it("reports leaves that let no light through", () => {
    expect(crownFaults(crownsWith(crownWith((x, y) => real(x, y).map((part) => part * 0.5))))[0]).toContain("too dark");
  });

  it("reports a crown of one green", () => {
    expect(crownFaults(crownsWith(crownWith((x, y) => [80, 120, 50].map((part) => part * (isLeafLit(x, y) ? 1 : 0.6))))).some((fault) => fault.includes("one green"))).toBe(true);
  });

  it("reports leaves on flat sheets", () => {
    expect(crownFaults(crownsWith(crownWith((x) => (x < 30 ? [120, 130, 48] : [40, 78, 40])))).some((fault) => fault.includes("flat sheets"))).toBe(true);
  });

  it("reports pale glare, and does not take the sky for it", () => {
    const withHole = (hole) => crownWith((x, y) => (y < 10 ? hole : real(x, y)));
    expect(crownFaults(crownsWith({ ...photo, glare: withHole([176, 170, 152]).glare })).some((fault) => fault.includes("pale glare"))).toBe(true);
    expect(withHole([170, 200, 225]).glare).toBe(0);
  });

  it("does not judge by a handful of sunny crowns", () => {
    expect(crownFaults(crownsWith(photo).slice(0, 3))).toHaveLength(1);
    expect(crownFaults(crownsWith(photo).map((crown) => ({ ...crown, light: "overcast" })))[0]).toContain("only 0");
  });
});
