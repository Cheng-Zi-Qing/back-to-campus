import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../mapPackage";
import { overlappingCarriageways } from "./dividedStreets";
import type { Carriageway } from "./dividedStreets";

const map = JSON.parse(rawMap) as MapSummary;
const half = (x: number, isNorthbound: boolean, width: number): Carriageway => ({ kind: "secondary", width, oneway: true, points: isNorthbound ? [[x, 100], [x, 0]] : [[x, 0], [x, 100]] });

describe("overlappingCarriageways", () => {
  it("reports both halves of a divided street that are painted over each other", () => {
    expect(overlappingCarriageways([half(0, true, 13), half(10, false, 13)])).toHaveLength(2);
  });

  it("accepts halves with a strip between them, and one-way streets that run the same way", () => {
    expect(overlappingCarriageways([half(0, true, 8), half(10, false, 8)])).toEqual([]);
    expect(overlappingCarriageways([half(0, true, 13), half(10, true, 13)])).toEqual([]);
  });

  it("finds none on the campus map", () => {
    expect(overlappingCarriageways(map.lines).map(({ kind, at }) => `${kind} at ${at.map(Math.round).join(",")}`)).toEqual([]);
  });
});
