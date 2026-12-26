import { describe, expect, it } from "vitest";
import { sheetsIn } from "./sheetCount.mjs";

describe("sheetsIn", () => {
  it("reads the number of paper-thin sheets out of the answer of the paper check", () => {
    expect(sheetsIn("  not looked at: a\n35 sheets in 76 buildings show a paper-thin edge, 354 m in all\nNOT PASSED\n")).toBe(35);
    expect(sheetsIn("0 sheets in 76 buildings show a paper-thin edge, 0 m in all\nPASSED\n")).toBe(0);
  });

  it("does not count a campus with a building that cannot be built", () => {
    expect(() => sheetsIn("  BROKEN hall.ts buildHall: it cannot be built\n0 sheets in 75 buildings show a paper-thin edge, 0 m in all\n")).toThrow("cannot be built");
  });

  it("does not take a broken check for a clean campus", () => {
    expect(() => sheetsIn("Error: no map")).toThrow("paper check");
  });
});
