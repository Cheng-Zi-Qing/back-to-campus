import { describe, expect, it } from "vitest";
import { mapUrl } from "./mapUrl.mjs";

const MAIN = "/home/someone/back-to-campus";
const DESK = `${MAIN}/.claude/worktrees/ui-hall`;

describe("the page a tool opens", () => {
  it("is the usual one in the main checkout", () => {
    expect(mapUrl({ folder: MAIN })).toBe("http://localhost:5199/map.html");
  });
  it("is the one that was given, wherever the tool runs", () => {
    for (const folder of [MAIN, DESK]) expect(mapUrl({ given: "http://localhost:5312/map.html", folder })).toBe("http://localhost:5312/map.html");
  });
  it("must be given at a desk, where the usual one would show the main checkout", () => {
    expect(() => mapUrl({ folder: DESK })).toThrow("MAP_URL");
    expect(() => mapUrl({ folder: `${DESK}/schools/ui` })).toThrow("MAP_URL");
  });
});
