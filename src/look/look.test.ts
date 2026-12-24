import * as fc from "fast-check";
import { ShaderChunk } from "three";
import { describe, expect, it } from "vitest";
import { drawnChunks } from "./drawnShading";
import { addressInLook, lookFrom, otherLook } from "./look";

describe("the look of the campus", () => {
  it("is realistic unless the address asks for the drawn one", () => {
    expect(lookFrom("?school=ui")).toBe("real");
    expect(lookFrom("?school=ui&look=watercolour")).toBe("real");
    expect(lookFrom("?school=ui&look=drawn")).toBe("drawn");
  });

  it("switches in place: same school, same spot", async () => {
    const coordinate = fc.double({ min: -3000, max: 3000, noNaN: true });
    await fc.assert(fc.property(coordinate, coordinate, fc.constantFrom("real" as const, "drawn" as const), (x, z, look) => {
      const pose = { x, z, heading: 1.25, pitch: -0.1 };
      const address = new URL(addressInLook("http://localhost:5199/map.html?school=nu#1,2,3,4", look, pose));
      expect(address.searchParams.get("school")).toBe("nu");
      expect(lookFrom(address.search)).toBe(look);
      const [toX = NaN, toZ = NaN, heading, pitch] = address.hash.slice(1).split(",").map(Number);
      expect(toX).toBeCloseTo(x, 1);
      expect(toZ).toBeCloseTo(z, 1);
      expect([heading, pitch]).toEqual([1.25, -0.1]);
    }));
  });

  it("goes back after two switches", () => {
    expect(otherLook(otherLook("drawn"))).toBe("drawn");
  });

  it("finds every place it changes in the shaders, and leaves the originals alone", () => {
    const before = { ...ShaderChunk };
    const drawn = drawnChunks(ShaderChunk);
    for (const [name, code] of Object.entries(drawn)) expect(code).not.toBe(before[name as keyof typeof before]);
    expect({ ...ShaderChunk }).toEqual(before);
  });

  it("refuses to run when a shader no longer has the line it changes", () => {
    expect(() => drawnChunks({ ...ShaderChunk, map_fragment: "" })).toThrow("map_fragment");
  });
});
