import { describe, expect, it } from "vitest";
import { brightestDirection } from "./brightestDirection";

function panorama(width: number, height: number, brightX: number, brightY: number) {
  const data = new Float32Array(width * height * 4).fill(0.1);
  data.fill(50, (brightY * width + brightX) * 4, (brightY * width + brightX) * 4 + 3);
  return { data, width, height };
}

describe("brightestDirection", () => {
  it("finds a sun at the centre of the panorama straight along +x... at the horizon", () => {
    const direction = brightestDirection(panorama(64, 32, 32, 16));
    expect(Math.abs(direction.y)).toBeLessThan(0.1);
    expect(direction.x).toBeCloseTo(1, 1);
  });

  it("puts the first image row overhead", () => {
    expect(brightestDirection(panorama(64, 32, 10, 0)).y).toBeGreaterThan(0.99);
  });
});
