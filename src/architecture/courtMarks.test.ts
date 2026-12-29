import { describe, expect, it } from "vitest";
import { BASKETBALL, basketballMarks, basketballSize } from "./basketballMarks";
import { courtRing, mirroredAlong, toCourt, toWorld } from "./courtMarks";
import type { CourtMark, Spot, Stroke, Word } from "./courtMarks";
import { FOOTBALL, footballMarks, footballSize, YARD } from "./footballMarks";
import type { FootballPlan } from "./footballMarks";
import { PICKLEBALL, pickleballMarks } from "./pickleballMarks";

const FIELD: FootballPlan = { playYards: 100, border: 1.2, slant: 0, inks: { line: "white", endZone: "black", letters: "gold", drill: "orange" }, startWord: { text: "HOME", wide: 20, high: 6, across: 0 }, farWord: { text: "AWAY", wide: 20, high: 6, across: 0 } };
const HOOP_INKS = { floor: "floor", lane: "lane", threePoint: "three", circle: "circle", line: "white" };
const PICKLE_INKS = { court: "court", kitchen: "kitchen", line: "white" };
const strokes = (marks: readonly CourtMark[]): Stroke[] => marks.filter((mark) => mark.kind === "stroke");
const words = (marks: readonly CourtMark[]): Word[] => marks.filter((mark) => mark.kind === "word");
const spotsOf = (mark: CourtMark): readonly Spot[] => {
  switch (mark.kind) {
    case "area": return [[mark.along[0], mark.across[0]], [mark.along[1], mark.across[1]]];
    case "stroke": return mark.path;
    case "fill": return mark.outline;
    case "word": return [mark.at];
  }
};
const textDirection = ({ turn }: Word): Spot => [Math.cos(turn), Math.sin(turn)];
const textUp = ({ turn }: Word): Spot => [Math.sin(turn), -Math.cos(turn)];

describe("the place of a court", () => {
  it.each([0, 0.4, 2.2, -1.3])("comes back from the world to the same spot when turned by %s", (turn) => {
    const place = { x: -1685, z: 38, turn };
    const [along, across] = toCourt(place, toWorld(place, [12.5, -7]));
    expect(along).toBeCloseTo(12.5);
    expect(across).toBeCloseTo(-7);
  });

  it("is not mirrored: across lies to the right of along when seen from above", () => {
    expect(toWorld({ x: 0, z: 0, turn: 0 }, [0, 1])).toEqual([0, 1]);
    expect(courtRing({ x: 0, z: 0, turn: 0 }, { long: 10, wide: 4 })).toEqual([[-5, -2], [5, -2], [5, 2], [-5, 2]]);
  });
});

describe("a football field", () => {
  const marks = footballMarks(FIELD);

  it("is 120 yards by 53 and a third inside its border", () => {
    expect(footballSize({ playYards: 100, border: 0 })).toEqual({ long: expect.closeTo(109.73, 2), wide: expect.closeTo(48.77, 2) });
  });

  it("has a line across every five yards and four short ones at the yards between", () => {
    const across = strokes(marks).filter(({ path: [from, to], wide }) => wide === FOOTBALL.line && from?.[0] === to?.[0]);
    const long = across.filter(({ path: [from, to] }) => Math.abs((to?.[1] ?? 0) - (from?.[1] ?? 0)) > 40);
    expect(long).toHaveLength(19);
    expect(across).toHaveLength(19 + 80 * 4);
  });

  it("counts up to the middle and down again on both sides", () => {
    const side = words(marks).filter(({ at: [, across], size }) => across > 0 && size.high < 3).toSorted((a, b) => a.at[0] - b.at[0]);
    expect(side.map(({ text }) => text).join("")).toBe("102030405040302010");
  });

  it("stands its numbers with their feet to the nearest sideline", () => {
    for (const word of words(marks).filter(({ size }) => size.high < 3)) expect(Math.sign(textUp(word)[1])).toBe(-Math.sign(word.at[1]));
  });

  it("stands its end words with their feet to the field", () => {
    for (const word of words(marks).filter(({ size }) => size.high > 3)) expect(Math.sign(textUp(word)[0])).toBe(Math.sign(word.at[0]));
  });

  it("points every arrow to the nearer goal and has none at the middle", () => {
    const arrows = marks.filter((mark) => mark.kind === "fill");
    expect(arrows).toHaveLength(16);
    for (const { outline: [foot, tip] } of arrows) expect(Math.abs(tip?.[0] ?? 0)).toBeGreaterThan(Math.abs(foot?.[0] ?? 0));
  });

  it("goes on counting past the middle when it is cut short, and the end zone covers half of its last number", () => {
    const short = footballMarks({ ...FIELD, playYards: 80 });
    const goal = 40 * YARD;
    const last = words(short).filter(({ size, at: [along, across] }) => size.high < 3 && across > 0 && Math.abs(along - goal) < 2);
    expect(last.map(({ text }) => text)).toEqual(["2", "0"]);
    const zone = short.findIndex((mark) => mark.kind === "area" && mark.ink === "black" && Math.abs(mark.along[0] - goal) < 0.01);
    expect(zone).toBeGreaterThan(short.findLastIndex((mark) => mark.kind === "word" && mark.size.high < 3));
  });
});

describe("a basketball court", () => {
  const marks = basketballMarks({ inks: HOOP_INKS });

  it("is the same at both ends", () => {
    const corner = ([along, across]: Spot): string => `${along.toFixed(3)},${across.toFixed(3)}`.replaceAll("-0.000", "0.000");
    const rounded = (all: readonly CourtMark[]) => all.map((mark) => `${mark.kind} ${mark.ink} ${[...new Set(spotsOf(mark).map(corner))].toSorted().join(" ")}`).toSorted();
    expect(rounded(marks.map(mirroredAlong))).toEqual(rounded(marks));
  });

  it("keeps every mark on the floor", () => {
    const { long, wide } = basketballSize({});
    for (const [along, across] of marks.flatMap(spotsOf)) {
      expect(Math.abs(along)).toBeLessThanOrEqual(long / 2 + 1e-9);
      expect(Math.abs(across)).toBeLessThanOrEqual(wide / 2 + 1e-9);
    }
  });

  it("has its three point line 19 feet 9 inches from the hoop and its key inside it", () => {
    const [three, key] = marks.filter((mark) => mark.kind === "fill");
    const tip = (outline: readonly Spot[] = []) => Math.min(...outline.map(([along]) => along));
    expect(basketballSize({}).long / 2 - tip(three?.outline)).toBeCloseTo(BASKETBALL.hoopFromEnd + 6.02, 2);
    expect(tip(key?.outline)).toBeGreaterThan(tip(three?.outline));
  });

  it("can be longer without changing its ends", () => {
    const longer = basketballMarks({ long: 28, inks: HOOP_INKS });
    const [normal, stretched] = [marks, longer].map((all) => Math.max(...all.filter((mark) => mark.kind === "fill").flatMap(({ outline }) => outline.map(([along]) => along))));
    expect((stretched ?? 0) - (normal ?? 0)).toBeCloseTo((28 - BASKETBALL.long) / 2);
  });
});

describe("a pickleball court", () => {
  const marks = pickleballMarks({ inks: PICKLE_INKS });

  it("is 44 by 20 feet with 7 feet on each side of the net where no volley is allowed", () => {
    expect([PICKLEBALL.long, PICKLEBALL.wide]).toEqual([expect.closeTo(13.41, 2), expect.closeTo(6.1, 2)]);
    expect(marks.find((mark) => mark.kind === "area" && mark.ink === "kitchen")).toMatchObject({ along: [expect.closeTo(-2.134, 2), expect.closeTo(2.134, 2)] });
  });

  it("has no line between left and right in front of the net", () => {
    const middle = strokes(marks).filter(({ path }) => path.every(([, across]) => across === 0));
    expect(middle).toHaveLength(2);
    for (const { path } of middle) for (const [along] of path) expect(Math.abs(along)).toBeGreaterThan(2);
  });
});

it("reads every word along its own direction", () => {
  const [home] = words(footballMarks(FIELD)).filter(({ text }) => text === "HOME");
  expect(home && textDirection(home).map((value) => Math.round(value) + 0)).toEqual([0, -1]);
});
