import { describe, expect, it } from "vitest";
import { freshLines, newsOf, proofLines } from "./proveReport.mjs";

const known = [{ name: "decks", isPassed: false, faults: ["FAULT path at 346,320"] }];

describe("what is new since the last look at the campus", () => {
  it("is named with its check, also when older faults of that check come first", () => {
    const readings = [{ name: "decks", isPassed: false, faults: ["FAULT path at 346,320", "FAULT stair at 1,2"] }];
    expect(freshLines(newsOf(known, readings))).toEqual(["NEW since the last time  decks: FAULT stair at 1,2"]);
  });

  it("names a check that failed without a fault, since it did not run to its end", () => {
    const readings = [{ name: "walkways", isPassed: false, faults: [] }];
    expect(freshLines(newsOf(known, readings))).toEqual(["DID NOT RUN  walkways: it failed without naming a fault"]);
  });

  it("is said to be nothing when every fault was known", () => {
    expect(freshLines(newsOf(known, known))).toEqual(["nothing new since the last time"]);
  });
});

describe("what a change broke", () => {
  it("leaves out the faults that were there before", () => {
    const readings = [{ name: "decks", isPassed: false, faults: ["FAULT path at 346,320", "FAULT stair at 1,2"] }];
    expect(newsOf(known, readings)).toEqual([{ name: "decks", isPassed: false, faults: ["FAULT stair at 1,2"], known: 1 }]);
  });

  it("passes a check whose only faults are known", () => {
    expect(newsOf(known, known)).toEqual([{ name: "decks", isPassed: true, faults: [], known: 1 }]);
  });

  it("does not take the fault of another check for a known one", () => {
    expect(newsOf(known, [{ name: "links", isPassed: false, faults: ["FAULT path at 346,320"] }])[0].isPassed).toBe(false);
  });

  it("never passes a check that failed without naming a fault", () => {
    expect(newsOf(known, [{ name: "decks", isPassed: false, faults: [] }])[0].isPassed).toBe(false);
  });

  it("names every new fault in full and only counts the known ones", () => {
    const faults = Array.from({ length: 9 }, (_, index) => `FAULT lamp ${index}`);
    const lines = proofLines([{ name: "lamps", isPassed: false, faults, known: 0 }, { name: "decks", isPassed: true, faults: [], known: 1 }, { name: "earth", isPassed: true, faults: [], known: 0 }]);
    expect(lines).toEqual(["NEW         lamps", ...faults.map((fault) => `    ${fault}`), "known       decks (1)", "passed      earth", "NOT PASSED: lamps"]);
  });

  it("says passed when nothing is new", () => {
    expect(proofLines([{ name: "earth", isPassed: true, faults: [], known: 0 }]).at(-1)).toBe("PASSED");
  });
});
