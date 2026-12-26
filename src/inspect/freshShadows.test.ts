import { describe, expect, it } from "vitest";
import { withFreshShadows } from "./freshShadows";

function stage() {
  const told: string[] = [];
  const shadows = { drawShadowsAlways: (isAlways: boolean) => told.push(isAlways ? "always" : "rest") };
  return { told, shadows };
}

describe("what an inspector measures", () => {
  it("is drawn with fresh shadows, which rest again afterwards", () => {
    const { told, shadows } = stage();
    const { frame } = withFreshShadows({ frame: (count: number) => { told.push("measured"); return count * 2; } }, shadows);
    expect(frame(3)).toBe(6);
    expect(told).toEqual(["always", "measured", "rest"]);
  });

  it("lets the shadows rest again even when the measuring fails", () => {
    const { told, shadows } = stage();
    const { frame } = withFreshShadows({ frame: () => { throw new Error("no such part"); } }, shadows);
    expect(frame).toThrow("no such part");
    expect(told).toEqual(["always", "rest"]);
  });
});
