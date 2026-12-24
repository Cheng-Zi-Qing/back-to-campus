import { describe, expect, it } from "vitest";
import { cloudLight, patchOf, sunsetFaults, warmHighShare } from "./sunsetFaults.mjs";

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

  it("reads light and saturation from a picture", () => {
    expect(patchOf([[255, 255, 255]])).toEqual({ light: expect.closeTo(1), saturation: 0 });
  });
});
