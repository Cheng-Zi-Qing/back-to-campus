import { describe, expect, it } from "vitest";
import { inspectVerdict } from "./inspectVerdict.mjs";

const drop = { x: 10, z: 20, kind: "ends in the air", detail: "1.5 m above what comes next" };
const dock = { x: 10.4, z: 20.3, evidence: "Street View 2015-10: bumpers at the edge" };
const clean = { isScanned: true, hasComparison: true, differences: [], faults: [], docks: [], open: [], unseen: [], offColor: [] };

describe("the verdict of an inspection", () => {
  it("passes a building whose only drop is a known loading dock", () => {
    expect(inspectVerdict({ ...clean, faults: [drop], docks: [dock] })).toEqual({ isPassed: true, placed: [], text: "PASSED" });
  });

  it("counts exactly the placement faults it lists", () => {
    const elsewhere = { ...drop, x: 14 };
    const { isPassed, placed, text } = inspectVerdict({ ...clean, faults: [drop, elsewhere], docks: [dock] });
    expect([isPassed, placed]).toEqual([false, [elsewhere]]);
    expect(text).toContain("1 placement faults");
  });

  it("counts a difference only when it has no reason", () => {
    expect(inspectVerdict({ ...clean, differences: [{ reason: "a tree" }] }).isPassed).toBe(true);
    expect(inspectVerdict({ ...clean, differences: [{ reason: null }] }).text).toContain("1 differences without a reason");
  });

  it.each([{ isScanned: false }, { hasComparison: false }, { open: [{}] }, { unseen: [{}] }, { offColor: [{}] }])("does not pass with %o", (lack) => {
    expect(inspectVerdict({ ...clean, ...lack }).isPassed).toBe(false);
  });
});
