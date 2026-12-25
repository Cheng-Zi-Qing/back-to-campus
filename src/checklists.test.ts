import { describe, expect, it } from "vitest";
import { openStates, unfinishedParts } from "./world/buildingChecks";

type PlaceRecord = Readonly<{ id: string; detail: string; osm?: unknown; madeBeforeChecklists?: boolean }>;
const placeFiles = import.meta.glob<string>("../schools/*/places.json", { query: "?raw", import: "default", eager: true });
const checklists = import.meta.glob<string>("../schools/*/references/*.md", { query: "?raw", import: "default", eager: true });
const STATES = ["done", "simplified", "guessed", "missing"] as const;
const SIDES = ["East side", "South side", "West side", "North side"] as const;
const LEFT_OUT = /^not (placed|drawn|built|made)$/;
const FEWEST_PARTS = 10;
const LARGEST_DEBT = 5;
const MOST_UNFINISHED = 28;

const crafted = Object.entries(placeFiles).flatMap(([file, text]) => {
  const { places } = JSON.parse(text) as { places: readonly PlaceRecord[] };
  return places.filter(({ detail, osm }) => detail === "crafted" && osm !== undefined)
    .map((place) => ({ ...place, checklist: checklists[file.replace("places.json", `references/${place.id}.md`)] ?? "" }));
});
const owing = crafted.filter(({ madeBeforeChecklists }) => madeBeforeChecklists === true);
const listed = crafted.filter((place) => !owing.includes(place)).map(({ id, checklist }) => [id, checklist] as const);

const partRows = (text: string): string[][] =>
  text.split("\n").filter((line) => line.startsWith("|") && !line.startsWith("|---") && !line.startsWith("| Part"))
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));

describe("checklists of crafted buildings in every school", () => {
  it("never adds buildings to those made before checklists existed", () => {
    expect(owing.length).toBeLessThanOrEqual(LARGEST_DEBT);
  });

  it("never adds a building that is handed over with parts still to do", () => {
    const unfinished = listed.filter(([, text]) => unfinishedParts(openStates(text)).length > 0).map(([id]) => id);
    expect(unfinished.length, unfinished.join(", ")).toBeLessThanOrEqual(MOST_UNFINISHED);
  });

  it.each(listed)("%s lists the parts of all four sides", (_, text) => {
    const headings = text.split("\n").filter((line) => line.startsWith("## ")).join();
    expect(SIDES.filter((side) => !headings.includes(side))).toEqual([]);
  });

  it.each(listed)("%s gives evidence and a state for every part", (_, text) => {
    const rows = partRows(text);
    expect(rows.length).toBeGreaterThanOrEqual(FEWEST_PARTS);
    expect(rows.filter(([, evidence = "", state = ""]) => evidence === "" || !STATES.some((known) => known === state))).toEqual([]);
  });

  it.each(listed)("%s calls a part that is not there missing, not simplified", (_, text) => {
    expect(openStates(text).filter(({ state, missing }) => state === "simplified" && LEFT_OUT.test(missing))).toEqual([]);
  });
});
