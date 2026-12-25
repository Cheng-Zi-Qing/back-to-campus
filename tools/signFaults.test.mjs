import { describe, expect, it } from "vitest";
import { brokenCases, goldenFaults, repeatedCases, unprovenSigns } from "./signFaults.mjs";

const seen = [{ from: "41.66,-91.53", heading: 43, month: "2025-08" }];
const sign = { building: 1, title: "Hall", x: 10, z: 10 };
const standing = { building: 1, name: "Hall", answer: "standing", at: [11, 10], seen };

describe("signs need evidence", () => {
  it("reports a sign that a program placed on its own", () => {
    expect(unprovenSigns([sign], [])).toEqual([sign]);
  });

  it("reports a sign whose evidence says it is a guess", () => {
    expect(unprovenSigns([sign], [{ building: 1, evidence: "guessed: no photo shows the sign" }])).toEqual([sign]);
  });

  it("accepts a sign seen in a photograph", () => {
    expect(unprovenSigns([sign], [{ building: 1, evidence: "facades/0048: beside the flower bed" }])).toEqual([]);
  });
});

describe("golden cases of signs", () => {
  it("accepts a sign close to where it was seen", () => {
    expect(goldenFaults([standing], [sign])).toEqual([]);
  });

  it("judges the nearest sign of a building that has one at each corner", () => {
    expect(goldenFaults([standing], [sign, { ...sign, x: 60 }])).toEqual([]);
    expect(goldenFaults([standing], [{ ...sign, x: 60 }, sign])).toEqual([]);
  });

  it("reports a seen sign that is missing or far away", () => {
    expect(goldenFaults([standing], [])).toHaveLength(1);
    expect(goldenFaults([{ ...standing, at: [40, 10] }], [sign])).toEqual(["Hall: the sign stands 30 m from where it was seen"]);
  });

  it.each(["none", "unclear"])("reports a sign shown where the answer is %s", (answer) => {
    expect(goldenFaults([{ building: 1, name: "Hall", answer, seen }], [sign])).toHaveLength(1);
    expect(goldenFaults([{ building: 1, name: "Hall", answer, seen }], [])).toEqual([]);
  });

  it("reports a case that does not say where and when it was seen", () => {
    expect(brokenCases([standing])).toEqual([]);
    expect(brokenCases([{ ...standing, seen: [] }, { ...standing, seen: [{ from: "41.66,-91.53", month: "last year" }] }, { ...standing, at: undefined }, { ...standing, answer: "maybe" }])).toHaveLength(4);
  });
});

describe("an answer that there is no sign", () => {
  const lookedFrom = (...headings) => ({ building: 1, name: "Hall", answer: "none", seen: headings.map((heading) => ({ ...seen[0], heading })) });

  it("is refused after looking at one side only", () => {
    expect(brokenCases([lookedFrom(90)])).toEqual(["Hall: one side was looked at, that does not prove there is no sign; look at the other entrances or answer unclear"]);
    expect(brokenCases([lookedFrom(350, 20)])).toHaveLength(1);
  });

  it("is accepted after looking at two sides, or with the reason why one look is enough", () => {
    expect(brokenCases([lookedFrom(90, 180)])).toEqual([]);
    expect(brokenCases([{ ...lookedFrom(90), oneLookIsEnough: "a shop front in a row" }])).toEqual([]);
  });

  it("is refused next to another answer for the same building", () => {
    expect(repeatedCases([standing, lookedFrom(90, 180)])).toEqual(["Hall: answered twice, keep one case per building"]);
  });
});
