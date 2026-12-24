import { describe, expect, it } from "vitest";
import { colorFault, hazeFault, mirrorFault, shadowFault, sunFault } from "./skyFaults.mjs";

const clearSky = { red: 0.05, green: 0.2, blue: 0.7 };
const momentsOf = (cloudAt, sun = 2) => [0, 1].map((moment) => ({
  sun,
  samples: Array.from({ length: 1700 }, (_, index) => ({ ...(index % 2 === moment ? cloudAt(index / 10) : clearSky), degreesFromSun: index / 10 })),
}));
const pink = () => ({ red: 0.8, green: 0.3, blue: 0.4 });
const cooling = (degrees) => ({ red: 0.9 - degrees / 300, green: 0.4, blue: 0.2 + degrees / 400 });

const lookedAt = (color) => Array.from({ length: 300 }, (_, index) => ({ ...color, degreesFromSun: 20 + index / 2, elevation: index % 60 }));

describe("faults of the sky", () => {
  it("reports sunset clouds of one color, and passes clouds that cool away from the sun", () => {
    expect(colorFault(momentsOf(pink))).toMatch("do not cool");
    expect(colorFault(momentsOf(cooling))).toBeUndefined();
  });

  it("reports a sun that is darker than the clouds around it", () => {
    expect(sunFault(momentsOf(cooling, 0.3))).toMatch("cover the sun");
    expect(sunFault(momentsOf(cooling))).toBeUndefined();
  });

  it("reports shadows that do not come from the sun in the sky", () => {
    expect(shadowFault(20)).toMatch("20.0°");
    expect(shadowFault(1.8)).toBeUndefined();
  });

  it("reports a distance that fades to gray", () => {
    expect(hazeFault({ density: 0.0021, height: 100 })).toMatch("33%");
    expect(hazeFault({ density: 0.0009, height: 2 })).toBeUndefined();
  });

  it("reports windows that mirror a sunset while the sky overhead is blue", () => {
    expect(mirrorFault({ seen: lookedAt(clearSky), mirrored: lookedAt(pink()) })).toMatch("another sky");
    expect(mirrorFault({ seen: lookedAt(clearSky), mirrored: lookedAt({ red: 0.07, green: 0.25, blue: 0.8 }) })).toBeUndefined();
  });
});
