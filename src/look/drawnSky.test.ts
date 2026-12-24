import * as fc from "fast-check";
import { Color } from "three";
import { describe, expect, it } from "vitest";
import { WEATHER } from "../atmosphere/weather";
import { hazeSeenFrom } from "./drawnSky";

const leftAfter = (density: number, meters: number): number => Math.exp(-((density * meters) ** 2));

describe("the haze of the drawn look", () => {
  it("leaves the colors of the campus standing half a kilometer away", () => {
    for (const { drawn } of Object.values(WEATHER)) expect(leftAfter(drawn.hazeDensity, 500)).toBeGreaterThan(0.75);
  });

  it("cools the sunset clouds step by step away from the sun", () => {
    const { lowSunClouds } = WEATHER.sunset.drawn;
    const redwardHue = (color: number): number => {
      const { h } = new Color(color).getHSL({ h: 0, s: 0, l: 0 });
      return h > 0.5 ? h - 1 : h;
    };
    for (const stops of [lowSunClouds?.lit ?? [], lowSunClouds?.shaded ?? []]) {
      expect(stops).toHaveLength(5);
      const hues = stops.map(redwardHue);
      expect(hues).toEqual(hues.toSorted((a, b) => b - a));
    }
  });

  it("only gets thinner as the camera rises", async () => {
    const height = fc.double({ min: 0, max: 800, noNaN: true });
    await fc.assert(fc.property(height, height, (a, b) => {
      expect(hazeSeenFrom(0.001, Math.max(a, b))).toBeLessThanOrEqual(hazeSeenFrom(0.001, Math.min(a, b)));
    }));
  });
});
