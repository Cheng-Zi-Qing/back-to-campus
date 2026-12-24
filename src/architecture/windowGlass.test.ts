import { describe, expect, it } from "vitest";
import { createWindowGlass } from "./windowGlass";
import { WINDOW_GLASS } from "./windowLights";

describe("window glass", () => {
  it("mirrors about as much sky as a double pane when looked at straight on", () => {
    const { ior } = createWindowGlass({ color: 0x24424a });
    const mirrored = ((ior - 1) / (ior + 1)) ** 2;
    expect(mirrored).toBeGreaterThan(0.13);
    expect(mirrored).toBeLessThan(0.18);
  });

  it("is found by the lights that switch on at sunset", () => {
    expect(createWindowGlass({}).name).toBe(WINDOW_GLASS);
  });
});
