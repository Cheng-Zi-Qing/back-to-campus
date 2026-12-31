import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addedLines, hasLanded, judgeLanes, laneOf, MOST_COMMITS } from "./laneRules.mjs";

const rules = JSON.parse(readFileSync("lanes.json", "utf8"));
const quiet = { rules, mine: [], onMain: [], elsewhere: [], commits: 1, behind: 0 };
const faults = (work) => judgeLanes({ ...quiet, ...work }).faults.join("\n");

describe("the lanes", () => {
  it("give a file to the lane that names it most closely, and leave the rest to both", () => {
    expect(laneOf("src/world/buildings/massing.ts", rules)).toBe("buildings");
    expect(laneOf("src/world/ground.ts", rules)).toBe("surroundings");
    expect(laneOf("src/mapViewer.ts", rules)).toBe("shared");
  });

  it("tell apart the two sessions that both work around the buildings", () => {
    expect(["src/world/trees.ts", "src/assets/trees/leafTextures.ts", "src/world/thinBlades.ts"].map((file) => laneOf(file, rules))).toEqual(["surroundings", "surroundings", "surroundings"]);
    expect(["src/world/growth.ts", "src/assets/materials/loadSurface.ts", "src/look/dressing.ts", "tools/opening.mjs"].map((file) => laneOf(file, rules))).toEqual(["loading", "loading", "loading", "loading"]);
  });

  it("give the files that only join parts to nobody, though they lie in a folder of one lane", () => {
    expect(rules.shared.map((file) => laneOf(file, rules))).toEqual(rules.shared.map(() => "shared"));
  });

  it("keep the lessons of each lane in a file of its own", () => {
    for (const lane of Object.keys(rules.lanes)) expect(laneOf(`docs/lessons/${lane}.md`, rules)).toBe(lane);
  });

  it("only name files that exist", () => {
    const named = [...Object.values(rules.lanes).flat(), ...rules.shared, ...Object.values(rules.agreements).flatMap(({ files }) => files)];
    expect(named.filter((path) => !existsSync(path))).toEqual([]);
  });

  it("keep the viewer a place where parts are only put together", () => {
    const { file, lines, functions } = rules.assembly;
    const text = readFileSync(file, "utf8");
    expect(text.split("\n").length).toBeLessThanOrEqual(lines);
    expect(text.match(/^(async )?function /gm)?.length ?? 0).toBeLessThanOrEqual(functions);
  });

  it("find nothing wrong with work in one lane that is up to date", () => {
    expect(faults({ mine: ["src/world/ground.ts", "AGENTS.md"] })).toBe("");
  });

  it("report a file that main changed too", () => {
    expect(faults({ mine: ["src/mapViewer.ts"], onMain: ["src/mapViewer.ts"], behind: 2 })).toContain("src/mapViewer.ts");
  });

  it("report an agreement that main changed, though no file is shared", () => {
    expect(faults({ mine: ["src/physics/solids.ts"], onMain: ["src/world/buildings/passages.ts"], behind: 1 })).toContain("walls and ways through");
  });

  it("report the same file in the work of another branch", () => {
    expect(faults({ mine: ["src/renderer.ts"], elsewhere: [{ branch: "feat/other", files: ["src/renderer.ts"] }] })).toContain("feat/other");
  });

  it("leave out a branch whose lines have all reached main by a squash merge", () => {
    const branch = addedLines("--- a/x\n+++ b/x\n@@ -1 +1,2 @@\n-old\n+one\n+  two\n");
    expect(branch).toEqual(["one", "two"]);
    expect(hasLanded(branch, addedLines("+one\n+between\n+two\n"))).toBe(true);
    expect(hasLanded(branch, addedLines("+one\n"))).toBe(false);
    expect(hasLanded([], [])).toBe(false);
  });

  it("report files of the other lane mixed into the work, not work wholly in the other lane", () => {
    expect(faults({ mine: ["src/world/ground.ts", "src/look/dressing.ts", "src/architecture/glass.ts"] })).toContain("src/architecture/glass.ts");
    expect(faults({ mine: ["src/architecture/glass.ts"] })).toBe("");
  });

  it("report work that has been kept back too long", () => {
    expect(faults({ mine: ["src/world/ground.ts"], commits: MOST_COMMITS + 1 })).toContain("merge");
    expect(faults({ mine: ["src/world/ground.ts"], commits: MOST_COMMITS })).toBe("");
  });
});
