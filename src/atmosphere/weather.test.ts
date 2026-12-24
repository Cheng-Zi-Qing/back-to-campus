import { describe, expect, it } from "vitest";
import { WEATHER } from "./weather";
import type { Weather } from "./weather";

const lightOnLand = ({ sun, fill, exposure }: Weather): number => (sun.intensity + fill.intensity) * exposure;
const lightInWater = ({ water: { bodyLight: [red, green, blue] }, exposure }: Weather): number => (0.2126 * red + 0.7152 * green + 0.0722 * blue) * exposure;

describe("light on land and water", () => {
  it("dims the water at sunset as much as the land", () => {
    const land = lightOnLand(WEATHER.sunset) / lightOnLand(WEATHER.day);
    const water = lightInWater(WEATHER.sunset) / lightInWater(WEATHER.day);
    expect(water / land).toBeGreaterThan(0.5);
    expect(water / land).toBeLessThan(1);
  });
});
