import { describe, expect, it } from "vitest";
import { skyThroughBlades } from "./thinBlades";

describe("sky light through blades of grass", () => {
  it("adds to the light of the sky by the share of lawn, after all lights are known", () => {
    const code = skyThroughBlades("lawnShare");
    expect(code.indexOf("#include <lights_fragment_end>")).toBeLessThan(code.indexOf("reflectedLight.indirectDiffuse"));
    expect(code).toMatch(/indirectDiffuse \*= 1\.0 \+ [\d.]+ \* lawnShare;/);
  });

  it("leaves the drawn look alone", () => {
    expect(skyThroughBlades("1.0")).toMatch(/#ifndef DRAWN[\s\S]*indirectDiffuse[\s\S]*#endif/);
  });
});
