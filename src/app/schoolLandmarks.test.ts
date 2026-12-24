import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { loadLandmarks, NO_LANDMARKS, schoolIdFrom } from "./schoolLandmarks";

const sharedSources = import.meta.glob<string>(["../**/*.ts", "!../**/*.test.ts", "!../sampleViewer.ts"], { query: "?raw", import: "default", eager: true });

describe("choosing a school", () => {
  it("opens the pilot school unless the address names another", () => {
    expect(schoolIdFrom("")).toBe("ui");
    expect(schoolIdFrom("?school=nu")).toBe("nu");
  });

  it("refuses anything that could lead outside the schools folder", async () => {
    await fc.assert(fc.property(fc.string(), (text) => {
      const search = `?${new URLSearchParams({ school: `${text}/..` }).toString()}`;
      expect(() => schoolIdFrom(search)).toThrow("is not a school id");
    }));
  });
});

describe("landmarks of a school", () => {
  it("come from the folder of that school", async () => {
    const own = { ...NO_LANDMARKS, withOwnRoof: new Set([7]) };
    expect(await loadLandmarks("lakeside", { "../../schools/lakeside/landmarks/index.ts": async () => own })).toBe(own);
  });

  it("are simply absent where nothing has been modelled yet", async () => {
    expect(await loadLandmarks("lakeside", {})).toBe(NO_LANDMARKS);
  });

  it("are never named by shared code", () => {
    expect(Object.keys(sharedSources).length).toBeGreaterThan(50);
    expect(Object.entries(sharedSources).filter(([, source]) => /from "[^"]*schools\//.test(source)).map(([file]) => file)).toEqual([]);
  });
});
