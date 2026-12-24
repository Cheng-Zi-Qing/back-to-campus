import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sunDirection } from "../sunset/sunDirection";
import { sunTurn } from "./skyPanorama";

describe("turning a photographed sky", () => {
  it("puts the photographed sun over the sun of the scene, whatever the hour", async () => {
    const angles = fc.record({ across: fc.double({ min: 0, max: 1, noNaN: true }), azimuthDegrees: fc.integer({ min: 0, max: 359 }) });
    await fc.assert(fc.asyncProperty(angles, async ({ across, azimuthDegrees }) => {
      const sun = sunDirection({ azimuthDegrees, elevationDegrees: 20 });
      const seenAt = Math.atan2(sun.z, sun.x) / (2 * Math.PI) + 0.5 + sunTurn(across, sun);
      expect(seenAt).toBeCloseTo(across);
    }));
  });
});
