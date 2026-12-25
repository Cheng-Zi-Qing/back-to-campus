import { describe, expect, it } from "vitest";
import { blackShare, burningShare, cloudLight, patchOf, sunsetFaults, streakedShare, warmHighShare } from "./sunsetFaults.mjs";

const real = { sky: { light: 0.2, saturation: 0.65 }, ground: { light: 0.02, saturation: 0.4 }, sunElevation: 3, warmHigh: 0, clouds: 0.8 };
const blue = { red: 0.05, green: 0.2, blue: 0.6, degreesFromSun: 90, elevation: 40 };
const momentsOf = (cloud) => [0, 1].map((moment) => ({ samples: Array.from({ length: 400 }, (_, index) => (index % 2 === moment ? { ...blue, ...cloud } : blue)) }));

describe("faults of a sunset", () => {
  it("passes a sunset like the photos", () => {
    expect(sunsetFaults(real)).toEqual([]);
  });

  it("reports each way a sunset can look like day", () => {
    const starts = sunsetFaults({ sky: { light: 0.2, saturation: 0.2 }, ground: { light: 0.09 }, sunElevation: 4.2, warmHigh: 0.6, clouds: 2 }).map((fault) => fault.slice(0, 13));
    expect(starts).toEqual(["the ground is", "the sky aroun", "the sun is st", "warm color fi", "clouds away f"]);
  });

  it("reports ground too dark to walk on", () => {
    expect(sunsetFaults({ ...real, ground: { light: 0.002 } })[0]).toMatch("black");
  });

  it("measures clouds against the clear sky behind them", () => {
    expect(cloudLight(momentsOf({ red: 0.9, green: 0.7, blue: 0.6 }))).toBeGreaterThan(2);
    expect(cloudLight(momentsOf({ red: 0.12, green: 0.1, blue: 0.3 }))).toBeLessThan(1);
    expect(warmHighShare(momentsOf({}))).toBe(0);
  });

  it("tells a dark cloud from the clear sky by which color keeps coming back", () => {
    const low = { red: 0.2, green: 0.3, blue: 0.6, degreesFromSun: 90, elevation: 10 };
    const passing = Array.from({ length: 6 }, (_, moment) => ({ samples: Array.from({ length: 200 }, () => (moment < 2 ? { ...low, red: 0.05 + moment * 0.01, green: 0.05, blue: 0.2 } : low)) }));
    expect(cloudLight(passing)).toBeLessThan(0.5);
  });

  it("asks a drawn sunset for light enough to make out the buildings", () => {
    const drawn = { ...real, look: "drawn", ground: { light: 0.05 }, black: 0 };
    expect(sunsetFaults(drawn)).toEqual([]);
    expect(sunsetFaults({ ...drawn, black: 0.6 })[0]).toMatch("cannot be made out");
    expect(blackShare([[18, 28, 50], [90, 100, 130]])).toBe(0.5);
  });

  it("asks a realistic sunset for buildings that can be made out too", () => {
    expect(sunsetFaults({ ...real, black: 0.99 })).toEqual([expect.stringMatching("cannot be made out")]);
    expect(sunsetFaults({ ...real, ground: { light: 0.016 } })).toEqual([expect.stringMatching("black")]);
  });

  it("wants clouds burning over the sunset, but not the whole sky", () => {
    const low = { ...blue, degreesFromSun: 30, elevation: 15 };
    const skyWith = (burning) => [{ samples: Array.from({ length: 100 }, (_, index) => (index < burning ? { ...low, red: 0.8, blue: 0.2 } : low)) }];
    expect(burningShare(skyWith(30))).toBeCloseTo(0.3);
    expect(burningShare([{ samples: [{ ...low, red: 0.8, degreesFromSun: 120 }] }])).toBeUndefined();
    expect(sunsetFaults({ ...real, burning: 0.3 })).toEqual([]);
    expect(sunsetFaults({ ...real, burning: 0.02 })[0]).toMatch("no clouds burn");
    expect(sunsetFaults({ ...real, burning: 0.8 })[0]).toMatch("the whole sky burns");
  });

  it("finds streaks over the horizon but not level bands or an even glow", () => {
    const pictureOf = (lightAt) => Array.from({ length: 200 * 64 }, (_, pixel) => Array(3).fill(lightAt(pixel % 200, Math.floor(pixel / 200))));
    expect(streakedShare(pictureOf((x) => (Math.floor(x / 20) % 2) * 8 + 90), 200)).toBeGreaterThan(0.2);
    expect(streakedShare(pictureOf((x, y) => (Math.floor(y / 20) % 2) * 8 + 90), 200)).toBe(0);
    expect(streakedShare(pictureOf((x) => 90 + x * 0.5), 200)).toBe(0);
  });

  it("reads light and saturation from a picture", () => {
    expect(patchOf([[255, 255, 255]])).toEqual({ light: expect.closeTo(1), saturation: 0 });
  });
});
