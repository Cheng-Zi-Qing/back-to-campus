import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { sunDirection } from "./sunDirection";

const closeTo = (actual: number, expected: number) => expect(actual).toBeCloseTo(expected, 6);

describe("sunDirection", () => {
  it("points east at azimuth 90 on the horizon", () => {
    const direction = sunDirection({ azimuthDegrees: 90, elevationDegrees: 0 });
    closeTo(direction.x, 1);
    closeTo(direction.y, 0);
    closeTo(direction.z, 0);
  });

  it("points north (negative z) at azimuth 0", () => {
    const direction = sunDirection({ azimuthDegrees: 0, elevationDegrees: 0 });
    closeTo(direction.z, -1);
  });

  it("points south (positive z) at azimuth 180", () => {
    const direction = sunDirection({ azimuthDegrees: 180, elevationDegrees: 0 });
    closeTo(direction.z, 1);
  });

  it("points straight up at elevation 90", () => {
    const direction = sunDirection({ azimuthDegrees: 238, elevationDegrees: 90 });
    closeTo(direction.y, 1);
  });

  it("puts the winter Iowa City sunset in the west-south-west, just above the horizon", () => {
    const direction = sunDirection({ azimuthDegrees: 238, elevationDegrees: 3 });
    expect(direction.x).toBeLessThan(-0.8);
    expect(direction.z).toBeGreaterThan(0.4);
    expect(direction.y).toBeGreaterThan(0);
    expect(direction.y).toBeLessThan(0.06);
  });

  it("always returns a unit vector", async () => {
    await fc.assert(
      fc.property(
        fc.double({ min: -720, max: 720, noNaN: true }),
        fc.double({ min: -90, max: 90, noNaN: true }),
        (azimuthDegrees, elevationDegrees) => {
          const { x, y, z } = sunDirection({ azimuthDegrees, elevationDegrees });
          expect(Math.hypot(x, y, z)).toBeCloseTo(1, 9);
        },
      ),
    );
  });
});
