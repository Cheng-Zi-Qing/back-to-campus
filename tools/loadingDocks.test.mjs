import { describe, expect, it } from "vitest";
import { withoutLoadingDocks } from "./loadingDocks.mjs";

const drop = { x: 10, z: 20, kind: "ends in the air", detail: "1.5 m above what comes next" };
const dock = { x: 10.4, z: 20.3, evidence: "Street View 2015-10: bumpers at the edge" };

describe("loading docks", () => {
  it("may drop off where a truck backs in", () => {
    expect(withoutLoadingDocks([drop], [dock])).toEqual([]);
  });

  it("excuse no other place and no other fault", () => {
    const elsewhere = { ...drop, x: 14 };
    const inside = { ...drop, kind: "stands inside a wall" };
    expect(withoutLoadingDocks([elsewhere, inside], [dock])).toEqual([elsewhere, inside]);
  });

  it("need evidence", () => {
    expect(() => withoutLoadingDocks([drop], [{ ...dock, evidence: " " }])).toThrow(/evidence/);
  });
});
