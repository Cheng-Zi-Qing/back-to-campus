import { describe, expect, it } from "vitest";
import { clearAirAt, daylightFaults, shareAt, sunsetLightFaults, sunShare, wallShareAt, warmShift } from "./daylightFaults.mjs";

const GREEN_SHARE = 0.7152;
const OTHER_SHARE = 1 - GREEN_SHARE;
function pairOf(share, shift) {
  const blue = 0.5;
  const red = blue * shift;
  const green = (0.5 - 0.2126 * red - (OTHER_SHARE - 0.2126) * blue) / GREEN_SHARE;
  return { sun: [red, green, blue], shade: [0.5 / share, 0.5 / share, 0.5 / share] };
}
const photos = [4, 4.5, 5, 5, 5.5, 6, 7, 8].map((share, index) => pairOf(share, 0.9 + index * 0.06));

describe("daylight beside photos", () => {
  it("measures how many times brighter the sun is, and how much warmer", () => {
    expect(sunShare({ sun: [0.8, 0.8, 0.8], shade: [0.2, 0.2, 0.2] })).toBeCloseTo(4);
    expect(warmShift({ sun: [0.6, 0.5, 0.4], shade: [0.2, 0.2, 0.2] })).toBeCloseTo(1.5);
  });

  it("passes light within the spread of the photos", () => {
    expect(daylightFaults(photos, [pairOf(5.2, 1.1)])).toEqual([]);
  });

  it("reports shade as bright as on a cloudy day", () => {
    expect(daylightFaults(photos, [pairOf(2.2, 1.1)])).toEqual([expect.stringMatching("too bright")]);
  });

  it("reports black shade", () => {
    expect(daylightFaults(photos, [pairOf(14, 1.1)])).toEqual([expect.stringMatching("too dark")]);
  });

  it("reports shade bluer or warmer than in the photos", () => {
    expect(daylightFaults(photos, [pairOf(5.2, 2)])).toEqual([expect.stringMatching("too blue")]);
    expect(daylightFaults(photos, [pairOf(5.2, 0.5)])).toEqual([expect.stringMatching("too warm")]);
  });

  it("does not judge by a handful of photos, nor without a patch of ours", () => {
    expect(daylightFaults(photos.slice(0, 3), [pairOf(5, 1)])).toEqual([expect.stringMatching("only 3 pairs")]);
    expect(daylightFaults(photos, [])).toEqual([expect.stringMatching("no patch")]);
  });

  it("reads a share between two values", () => {
    expect(shareAt([1, 2, 3, 4, 5], 0.25)).toBe(2);
    expect(shareAt([1, 2], 0.5)).toBe(1.5);
  });
});

describe("the evening sun on walls", () => {
  it("agrees with the photos of sunlit ground by day", () => {
    const { sun, sky } = clearAirAt(47);
    const ground = (sun * Math.sin((47 * Math.PI) / 180) + sky) / sky;
    expect(ground).toBeGreaterThan(4.7);
    expect(ground).toBeLessThan(7.7);
  });

  it("fades as the sun sinks through thicker air", () => {
    expect([1, 3, 5, 8].map(wallShareAt)).toEqual([1, 3, 5, 8].map(wallShareAt).toSorted((a, b) => a - b));
  });

  it("reports walls on which the sun hardly shows, and burnt out ones", () => {
    expect(sunsetLightFaults([pairOf(1.8, 2)])).toEqual([expect.stringMatching("hardly shows")]);
    expect(sunsetLightFaults([pairOf(12, 2)])).toEqual([expect.stringMatching("burns out")]);
    expect(sunsetLightFaults([pairOf(4.5, 2)])).toEqual([]);
    expect(sunsetLightFaults([])).toEqual([expect.stringMatching("no wall")]);
  });
});
