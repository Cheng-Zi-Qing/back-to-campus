import { describe, expect, it } from "vitest";
import type { Probe } from "../architecture/openingProbe";
import { checklistFaults, doorFault, excuseFor, floorsAt, inwardAt, laneFault, lanesIntoWall, leadsIndoors, openStates, unfinishedParts, vehicleFault, walksIntoWall } from "./buildingChecks";
import type { LinkLine } from "./links";

const ring = [[0, 0], [20, 0], [20, 10], [0, 10]] as const;
const line = (kind: string, points: LinkLine["points"]): LinkLine => ({ kind, points, bridge: false, tunnel: false, width: 5, surface: null });
const probe = (changes: Partial<Probe>): Probe => ({ depth: 6, width: 6, headroom: 2.4, material: "bronze", ...changes });

describe("the floors a visitor can stand on before a door", () => {
  const deck = { points: [{ x: 0, y: 5, z: 0 }, { x: 10, y: 5, z: 0 }], width: 4, kind: "path" as const };

  it("counts the ground and every deck over it", () => {
    expect(floorsAt([deck], { x: 5, z: 1, ground: 2.9 })).toEqual([2.9, 5]);
  });

  it("knows only the ground beside a deck", () => {
    expect(floorsAt([deck], { x: 5, z: 3, ground: 2.9 })).toEqual([2.9]);
  });
});

describe("what the public map says ends at a wall", () => {
  it("finds the driveways, and keeps walks apart from them", () => {
    const lines = [line("service", [[40, 5], [20.2, 5]]), line("service", [[40, 30], [30, 30]]), line("footway", [[10, 30], [10, 10.3]])];
    expect(lanesIntoWall(lines, ring)).toEqual([{ x: 20.2, z: 5 }]);
    expect(walksIntoWall(lines, ring)).toEqual([{ x: 10, z: 10.3 }]);
  });

  it("knows a door that only a corridor of a skywalk or a tunnel leads to", () => {
    const lines = [{ ...line("corridor", [[40, 5], [20, 5]]), tunnel: true }, line("footway", [[10, 30], [10, 10]])];
    expect(leadsIndoors(lines, { x: 20, z: 5 })).toBe(true);
    expect(leadsIndoors(lines, { x: 10, z: 10 })).toBe(false);
  });

  it("does not take a driveway that runs on past the wall for a garage", () => {
    expect(lanesIntoWall([line("service", [[40, 5], [20.2, 5]]), line("service", [[20.2, 5], [20.4, 40]])], ring)).toEqual([]);
  });

  it("points into the building from any side, whichever way the ring turns", () => {
    for (const turned of [ring, [...ring].reverse()]) {
      expect(inwardAt(turned, { x: 20.3, z: 5 })).toMatchObject({ x: 20, z: 5, inward: [-1, 0] });
      expect(inwardAt(turned, { x: 10, z: 10.4 })).toMatchObject({ x: 10, z: 10, inward: [0, -1] });
    }
  });
});

describe("judging an entrance", () => {
  it("refuses a plate, a slot too narrow and a roof too low for cars", () => {
    expect(vehicleFault(probe({}))).toBeNull();
    expect(vehicleFault(probe({ depth: -0.1, width: 0 }))).toContain("flat");
    expect(vehicleFault(probe({ width: 1.9 }))).toContain("narrow");
    expect(vehicleFault(probe({ headroom: 1.6 }))).toContain("low");
    expect(vehicleFault(probe({ depth: Infinity, width: Infinity, headroom: Infinity, material: null }))).toContain("nothing");
  });

  it("accepts a room deeper than the probe reaches", () => {
    expect(vehicleFault(probe({ depth: Infinity, material: null }))).toBeNull();
  });

  it("forgives a lane drawn just beside the opening", () => {
    const wall = probe({ depth: -0.3, width: 0, material: "castStone" });
    expect(laneFault([wall, probe({})])).toBeNull();
    expect(laneFault([wall, wall])).toContain("castStone");
  });

  it("accepts a garage door that closes the opening", () => {
    expect(vehicleFault(probe({ depth: 0, width: 0, material: "door" }))).toBeNull();
  });

  it("accepts a loading dock, where a truck stops at the edge of a covered platform", () => {
    expect(vehicleFault(probe({ depth: 0, width: 0, material: "concrete", dock: 4.7 }))).toBeNull();
    expect(vehicleFault(probe({ depth: 0, width: 0, material: "concrete", dock: 1 }))).toContain("concrete");
    expect(doorFault([probe({ depth: 0, material: "concrete", dock: 4.7 })])).toContain("no door");
  });

  it("wants a door, glass or a way in where people walk", () => {
    expect(doorFault([probe({ depth: 0, material: "smoothStone" }), probe({ depth: 0.1, material: "curtainGlass" })])).toBeNull();
    expect(doorFault([probe({ depth: 3, material: "smoothStone" })])).toBeNull();
    expect(doorFault([probe({ depth: 0, material: "smoothStone" })])).toContain("smoothStone");
  });
});

describe("a way in that nobody can see", () => {
  const unseen = [{ x: -516.8, z: 187.3, reason: "the trees hide this wall" }];

  it("is excused with the written reason, at that spot only", () => {
    expect(excuseFor(unseen, { x: -516.2, z: 187.3 })).toBe("the trees hide this wall");
    expect(excuseFor(unseen, { x: -512, z: 187.3 })).toBeNull();
  });

  it("needs a reason", () => {
    expect(() => excuseFor([{ x: 0, z: 0, reason: " " }], { x: 0, z: 0 })).toThrow("reason");
  });
});

describe("reading a checklist", () => {
  it("lists what is still simplified, guessed or missing under its side", () => {
    const text = "## East side\n| Part (top to bottom) | Evidence | State | Still missing |\n|---|---|---|---|\n| Window | D | done |  |\n| Garage entrance | D | simplified | only the opening |\n";
    expect(openStates(text)).toEqual([{ side: "East side", part: "Garage entrance", state: "simplified", missing: "only the opening" }]);
  });

  it("does not call a building finished while a part is missing, or while an opening is only roughly made or guessed", () => {
    const row = (part: string, state: string): string => `| ${part} | D | ${state} | note |\n`;
    const text = `## East side\n${row("Iron fence", "missing")}${row("Dark doorway", "simplified")}${row("Small windows", "guessed")}${row("Architrave", "guessed")}${row("Arch", "done")}`;
    expect(unfinishedParts(openStates(text)).map(({ part }) => part)).toEqual(["Iron fence", "Dark doorway", "Small windows"]);
  });

  it("says at once which side has no heading, which row has no evidence or state, and that parts are too few", () => {
    const rows = (count: number, row: string): string => `${row}\n`.repeat(count);
    const done = "| Window | D | done |  |";
    const sides = "## East side: the wing\n## South side\n## West side\n## North side\n";
    expect(checklistFaults(`${sides}${rows(10, done)}`)).toEqual([]);
    expect(checklistFaults(`${sides.replace("## West side", "## West end")}${rows(10, done)}`)).toEqual(["no heading for the West side"]);
    expect(checklistFaults(`${sides}${rows(9, done)}`)).toEqual(["9 parts listed, at least 10 are needed"]);
    expect(checklistFaults(`${sides}${rows(10, done)}| Roof |  | done |  |\n| Wall | D | finished |  |\n`)).toEqual(["Roof: no evidence", 'Wall: state "finished" is not one of done, simplified, guessed, missing']);
  });
});
