import { describe, expect, it } from "vitest";
import { QUESTIONS, guesses, openQuestions } from "./photoAnswers.mjs";

const answered = Object.fromEntries(Object.keys(QUESTIONS).map((key) => [key, "ok"]));

describe("answers to the photo comparison", () => {
  it("asks every question of every view that has none", () => {
    expect(openQuestions({ views: [{ name: "south" }] })).toHaveLength(Object.keys(QUESTIONS).length);
  });

  it("is done when all are answered, and keeps faults open", () => {
    expect(openQuestions({ views: [{ name: "south", answers: answered }] })).toEqual([]);
    expect(openQuestions({ views: [{ name: "south", answers: { ...answered, doors: "fault: west door missing" } }] })).toEqual([{ view: "south", key: "doors", state: "fault: west door missing" }]);
  });

  it("does not take an answer without a verdict", () => {
    expect(openQuestions({ views: [{ name: "south", answers: { ...answered, doors: "looks fine" } }] })).toHaveLength(1);
  });

  it("lists guesses so that they can be reported", () => {
    expect(guesses({ views: [{ name: "south", answers: { ...answered, scale: "guess: no door in the photo" } }] })).toEqual([{ view: "south", key: "scale", state: "guess: no door in the photo" }]);
  });
});
