import { describe, expect, it } from "vitest";
import { joinJson, joinText } from "./joinWork.mjs";

const conflict = (ours, base, theirs) => ["before", "<<<<<<< ours", ...ours, "||||||| base", ...base, "=======", ...theirs, ">>>>>>> theirs", "after"].join("\n");

describe("joining the work of two desks", () => {
  it("keeps the entries that each side added to a list", () => {
    expect(joinText(conflict(["  { a }"], [], ["  { b },", "  { c }"]))).toEqual({ text: "before\n  { a },\n  { b },\n  { c }\nafter", open: 0 });
    expect(joinText(conflict(["  { a },"], [], ["  { b },"])).text).toBe("before\n  { a },\n  { b },\nafter");
  });

  it("keeps the calls that each side added to a list, but not a call that spans several lines", () => {
    expect(joinText(conflict(["    ...pieceAt(A, () => [a()]),"], [], ["    ...pieceAt(B, () => [b()]),"]))).toEqual({ text: "before\n    ...pieceAt(A, () => [a()]),\n    ...pieceAt(B, () => [b()]),\nafter", open: 0 });
    expect(joinText(conflict(["  ...pieceAt(A, () => {", "  }),"], [], ["  ...pieceAt(B, () => {", "  }),"])).open).toBe(1);
  });

  it("keeps an entry that both sides had, once", () => {
    expect(joinText(conflict(["  { old },", "  { a }"], ["  { old }"], ["  { old },", "  { b }"])).text).toBe("before\n  { old },\n  { a },\n  { b }\nafter");
  });

  it("joins lists written on one line", () => {
    const joined = joinText(conflict(["const walls: Ring[] = [...a, ...b];"], ["const walls: Ring[] = [...b];"], ["const walls: Ring[] = [...b, ...c];"]));
    expect(joined).toEqual({ text: "before\nconst walls: Ring[] = [...a, ...b, ...c];\nafter", open: 0 });
    expect(joinText(conflict(["new Set([A, B, C]);"], ["new Set([B, C]);"], ["new Set([C, D]);"])).text).toContain("new Set([A, C, D]);");
  });

  it("joins the names that each side added to one import, in the order of the alphabet", () => {
    const joined = joinText(conflict(['import { a, c, f } from "./looks";'], ['import { a, f, g } from "./looks";'], ['import { a, f, b, g } from "./looks";']));
    expect(joined).toEqual({ text: 'before\nimport { a, b, c, f } from "./looks";\nafter', open: 0 });
    expect(joinText(conflict(['import { a, b } from "./new";'], ['import { a } from "./old";'], ['import { a, c } from "./old";'])).open).toBe(1);
  });

  it("keeps the named texts that each side added, but not two texts for one name", () => {
    expect(joinText(conflict(['    "Old A": "New A",'], [], ['    "Old B": "New B",']))).toEqual({ text: 'before\n    "Old A": "New A",\n    "Old B": "New B",\nafter', open: 0 });
    expect(joinText(conflict(['    "Old A": "New A",'], [], ['    "Old A": "Other",'])).open).toBe(1);
  });

  it("leaves a place open where both sides changed the same thing", () => {
    const both = conflict(["  height: 3,"], ["  height: 1,"], ["  height: 2,"]);
    expect(joinText(both)).toEqual({ text: both, open: 1 });
  });

  it("puts whole statements one after the other, but never the lines of an entry that spans several", () => {
    expect(joinText(conflict(['import { a } from "./a";'], [], ['import { b } from "./b";'])).open).toBe(0);
    expect(joinText(conflict(['  "place": "a",', '  "at": {'], [], ['  "place": "b",', '  "at": {'])).open).toBe(1);
  });

  it("keeps the rows and sections that both sides added to a document, sections apart", () => {
    expect(joinText(conflict(["| Mon | hall |"], [], ["| Tue | tower |"])).text).toBe("before\n| Mon | hall |\n| Tue | tower |\nafter");
    expect(joinText(conflict(["## Hall", "", "- brick"], [], ["## Tower", "", "- glass"])).text).toBe("before\n## Hall\n\n- brick\n\n## Tower\n\n- glass\nafter");
  });

  it("leaves a line of a document open when both sides wrote it anew", () => {
    expect(joinText(conflict(["- [x] hall done"], ["- [ ] hall"], ["- [ ] hall, tower next"])).open).toBe(1);
  });

  it("joins data by its structure and refuses two answers to one question", () => {
    const base = { views: [{ id: 1 }], at: 1 };
    expect(joinJson(base, { views: [{ id: 1 }, { id: 2 }], at: 1 }, { views: [{ id: 1 }, { id: 3 }], at: 5 })).toEqual({ views: [{ id: 1 }, { id: 2 }, { id: 3 }], at: 5 });
    expect(joinJson(base, base, { views: [], at: 1 })).toEqual({ views: [], at: 1 });
    expect(() => joinJson(base, { ...base, at: 2 }, { ...base, at: 3 })).toThrow("at");
  });
});
