import { describe, expect, it } from "vitest";
import { bandingOf, grassFaults, openLawnSpots } from "./grassFaults.mjs";
import { patchLook } from "./waterFaults.mjs";

const SIZE = 16;
const AUTUMN_LAWN = [96, 104, 62];
const plain = (color) => Array.from({ length: SIZE * SIZE }, () => color);
const striped = (dark, light) => Array.from({ length: SIZE * SIZE }, (_, index) => (Math.floor(index / SIZE) % 2 === 0 ? dark : light));
const seenAs = (blocks) => ({ ...patchLook(blocks), banding: bandingOf(blocks) });
const spot = { x: -200, z: -80 };
const lawnOf = (overrides) => ({ spot, aerial: seenAs(plain(AUTUMN_LAWN)), down: seenAs(plain(AUTUMN_LAWN)), under: patchLook(plain(AUTUMN_LAWN)), edge: patchLook(plain(AUTUMN_LAWN)), beyond: patchLook(plain(AUTUMN_LAWN)), ...overrides });

describe("faults of the grass", () => {
  it("passes a lawn with the aerial's color, no stripes and no ring under the viewer", () => {
    expect(grassFaults(lawnOf({}))).toEqual([]);
  });

  it("reports a lawn that is yellower and stronger in color than the aerial", () => {
    expect(grassFaults(lawnOf({ down: seenAs(plain([150, 160, 40])) })).join("\n")).toMatch("not the color of the aerial");
  });

  it("reports mowing stripes the aerial does not show, in rows or in columns", () => {
    const rows = striped([80, 90, 50], [112, 120, 74]);
    const columns = rows.map((_, index) => rows[(index % SIZE) * SIZE]);
    expect(grassFaults(lawnOf({ down: seenAs(rows) })).join("\n")).toMatch("stripes");
    expect(grassFaults(lawnOf({ down: seenAs(columns) })).join("\n")).toMatch("stripes");
  });

  it("reports stripes that swap light and dark on the two sides of the viewer", () => {
    const rows = striped([80, 90, 50], [112, 120, 74]);
    const mirrored = rows.map((block, index) => (index % SIZE < SIZE / 2 ? block : rows[(index + SIZE) % rows.length]));
    expect(grassFaults(lawnOf({ down: seenAs(mirrored) })).join("\n")).toMatch("stripes");
  });

  it("allows the stripes the aerial has itself", () => {
    const stripes = seenAs(striped([80, 90, 50], [112, 120, 74]));
    expect(grassFaults(lawnOf({ aerial: stripes, down: stripes }))).toEqual([]);
  });

  it("reports a lawn that changes where the grass blades end", () => {
    expect(grassFaults(lawnOf({ under: patchLook(plain([130, 138, 86])) })).join("\n")).toMatch("under the viewer");
    expect(grassFaults(lawnOf({ edge: patchLook(plain([60, 66, 38])) })).join("\n")).toMatch("under the viewer");
  });
});

describe("a school whose lawns are drawn in another season than the aerial", () => {
  const inSeason = { season: "spring", color: "#5d7431", isOtherLight: true };

  it("reports a lawn that keeps the autumn color of the aerial", () => {
    expect(grassFaults(lawnOf({ inSeason, down: seenAs(plain([135, 143, 98])) })).join("\n")).toMatch("not the color it has in spring");
  });

  it("passes a lawn in the season's green, lighter because the sun is out", () => {
    expect(grassFaults(lawnOf({ inSeason, down: seenAs(plain([122, 150, 66])) }))).toEqual([]);
  });
});

describe("a lawn that is uneven in the aerial", () => {
  it("may be as much darker under the viewer as the aerial is there", () => {
    const darker = patchLook(plain([78, 86, 50]));
    const darkerBy = darker.lightness - patchLook(plain(AUTUMN_LAWN)).lightness;
    expect(grassFaults(lawnOf({ under: darker })).join("\n")).toMatch("under the viewer");
    expect(grassFaults(lawnOf({ under: darker, aerialSteps: [darkerBy, 0] }))).toEqual([]);
  });
});

describe("open lawn spots", () => {
  const cellMeters = 2;
  const [columns, rows] = [300, 300];
  const area = { west: 0, north: 0 };
  const lawnWhere = (isLawn) => Uint8Array.from({ length: columns * rows }, (_, index) => (isLawn((index % columns) * cellMeters, Math.floor(index / columns) * cellMeters) ? 1 : 0));
  const twoLawns = lawnWhere((x, z) => z > 100 && z < 200 && ((x > 50 && x < 150) || (x > 400 && x < 500)));
  const source = { lawn: twoLawns, columns, rows, cellMeters, area, trees: [], buildings: [] };

  it("stands in the middle of each lawn", () => {
    const found = openLawnSpots(source, 4).toSorted((one, other) => one.x - other.x);
    expect(found).toHaveLength(2);
    expect(Math.abs(found[0].x - 100)).toBeLessThanOrEqual(10);
    expect(Math.abs(found[1].x - 450)).toBeLessThanOrEqual(10);
    expect(Math.abs(found[0].z - 150)).toBeLessThanOrEqual(10);
  });

  it("keeps away from tree crowns", () => {
    const trees = [{ x: 100, z: 150, crownRadius: 6 }];
    const [first] = openLawnSpots({ ...source, trees }, 4).toSorted((one, other) => one.x - other.x);
    expect(first.x).toBeGreaterThan(400);
  });

  it("finds nothing on a strip of grass too narrow to judge", () => {
    expect(openLawnSpots({ ...source, lawn: lawnWhere((x, z) => z > 100 && z < 130) }, 4)).toEqual([]);
  });
});
