import { describe, expect, it } from "vitest";
import { dueAfter, withRound } from "./rounds.mjs";

const ROUND = { date: "2026-12-24", did: "closed the gap under the bridge", learned: "nothing new", filedIn: null };
const everythingExists = () => true;
const names = (count) => dueAfter(count).map(({ name }) => name);

describe("rounds of the loop", () => {
  it("numbers rounds and leaves earlier ones untouched", () => {
    const first = withRound([], ROUND, everythingExists);
    const second = withRound(first, { ...ROUND, did: "moved a tree" }, everythingExists);
    expect(first).toHaveLength(1);
    expect(second.map(({ round }) => round)).toEqual([1, 2]);
  });

  it("does not accept a lesson that was not written down anywhere", () => {
    const lesson = { ...ROUND, learned: "roads come in pieces" };
    expect(() => withRound([], lesson, everythingExists)).toThrow("where");
    expect(() => withRound([], { ...lesson, filedIn: "docs/NOWHERE.md" }, () => false)).toThrow("docs/NOWHERE.md");
    expect(withRound([], { ...lesson, filedIn: "docs/GROUND.md" }, everythingExists)[0].filedIn).toBe("docs/GROUND.md");
  });

  it("keeps the score and the time a round took", () => {
    expect(withRound([], { ...ROUND, score: { was: 90, is: 20 }, minutes: 12 }, everythingExists)[0]).toMatchObject({ score: { was: 90, is: 20 }, minutes: 12 });
  });

  it("asks for a patrol every third round, a review and a report every fifth, a fresh session every tenth", () => {
    expect(names(0)).toEqual([]);
    expect(names(1)).toEqual([]);
    expect(names(3)).toEqual(["patrol"]);
    expect(names(5)).toEqual(["review", "report"]);
    expect(names(10)).toEqual(["review", "report", "fresh session"]);
  });
});
