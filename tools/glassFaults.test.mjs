import { describe, expect, it } from "vitest";
import { glassFaults, glassOf, stencilOf, windowsOf } from "./glassFaults.mjs";

const SIZE = { width: 200, height: 200 };
const picture = (colorAt) => Uint8ClampedArray.from({ length: SIZE.width * SIZE.height * 4 }, (_, at) => {
  const pixel = at >> 2;
  return [...colorAt(pixel % SIZE.width, Math.floor(pixel / SIZE.width)), 255][at % 4];
});
const isPane = (x, y) => x >= 100 && x < 130 && ((y >= 60 && y < 90) || (y >= 140 && y < 170));
const dark = picture(() => [40, 40, 40]);
const marked = picture((x, y) => (isPane(x, y) ? [250, 40, 250] : [40, 40, 40]));
const windows = windowsOf(stencilOf(dark, marked, SIZE), SIZE);
const view = (values) => ({ light: 0.08, apart: 0.6, within: 0.6, upper: 1.6, ...values });
const photos = Array.from({ length: 24 }, (_, index) => view({ light: 0.05 + index * 0.003, apart: 0.4 + index * 0.02, upper: 1.1 + index * 0.08 }));

describe("window glass beside photos", () => {
  it("finds each window where the marked picture glows", () => {
    expect(windows).toHaveLength(2);
    expect(windows.flat().every((pixel) => isPane(pixel % SIZE.width, Math.floor(pixel / SIZE.width)))).toBe(true);
  });

  it("takes the bars of a window for part of one window", () => {
    const barred = picture((x, y) => (isPane(x, y) && x !== 115 ? [250, 40, 250] : [40, 40, 40]));
    expect(windowsOf(stencilOf(dark, barred, SIZE), SIZE)).toHaveLength(2);
  });

  it("measures how much brighter the upper windows are", () => {
    const { upper, within } = glassOf(picture((_, y) => (y < 100 ? [188, 188, 188] : [137, 137, 137])), windows, SIZE);
    expect(upper).toBeCloseTo(2, 1);
    expect(within).toBeCloseTo(0);
  });

  it("passes glass that lies among the photos", () => {
    expect(glassFaults(photos, photos)).toEqual([]);
  });

  it("reports glass that is dark and everywhere alike", () => {
    const faults = glassFaults(photos, photos.map(() => view({ light: 0.03, apart: 0.1, upper: 1 })));
    expect(faults).toHaveLength(3);
    expect(faults[0]).toContain("too dark");
  });

  it("does not judge from a handful of views", () => {
    expect(glassFaults(photos.slice(0, 5), photos.slice(0, 5))[0]).toContain("only 5 views");
  });
});
