import { describe, expect, it } from "vitest";
import { inTurns, linesOf, readingOf, seenLess } from "./healthReport.mjs";

describe("one table of all checks", () => {
  it("keeps the faults, and how much the check looked at", () => {
    const answer = "$ node tools/paper.mjs ui\n2 sheets in 102 buildings show a paper-thin edge\n  FAULT hall.ts buildHall: roof\n  BROKEN shed.ts buildShed: it cannot be built\nNOT PASSED\n";
    expect(readingOf("paper", { answer, isPassed: false })).toEqual({ name: "paper", isPassed: false, faults: ["FAULT hall.ts buildHall: roof", "BROKEN shed.ts buildShed: it cannot be built"], seen: 102 });
  });

  it("does not trust a check that ends well but names a fault", () => {
    expect(readingOf("signs", { answer: "  FAULT a sign in a wall\nPASSED\n", isPassed: true }).isPassed).toBe(false);
  });

  it("notices a check that looked at fewer buildings than the last time", () => {
    const [before, now] = [[{ name: "paper", seen: 102 }, { name: "names" }], [{ name: "paper", seen: 76 }, { name: "names" }]];
    expect(seenLess(before, now)).toEqual([{ name: "paper", before: 102, now: 76 }]);
    expect(seenLess([], now)).toEqual([]);
  });

  it("writes a line for each check and the faults under it, the failed ones first", () => {
    const lines = linesOf([{ name: "signs", isPassed: true, faults: [] }, { name: "walkways", isPassed: false, faults: ["FAULT 846.7,-292.5 Ramp"] }]);
    expect(lines).toEqual(["NOT PASSED  walkways", "    FAULT 846.7,-292.5 Ramp", "passed      signs"]);
  });

  it("runs no more than the given number at a time and keeps the order", async () => {
    let [running, most] = [0, 0];
    const answers = await inTurns([3, 1, 2, 1], 2, async (wait) => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, wait * 5));
      running -= 1;
      return wait * 10;
    });
    expect(answers).toEqual([30, 10, 20, 10]);
    expect(most).toBe(2);
  });
});
