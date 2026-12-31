import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { loadFirstLandmarks, loadLandmarks, NO_LANDMARKS, schoolIdFrom } from "./schoolLandmarks";

const sharedSources = import.meta.glob<string>(["../**/*.ts", "!../**/*.test.ts"], { query: "?raw", import: "default", eager: true });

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

describe("landmarks for the first view", () => {
  const whole = { ...NO_LANDMARKS, withOwnRoof: new Set([7]) };
  const nearStart = { create: async () => [] };
  const { create: _, ...plan } = { ...NO_LANDMARKS, withOwnRoof: new Set([1]) };
  const parts = (): Parameters<typeof loadFirstLandmarks>[2] & Readonly<{ asked: string[] }> => {
    const asked: string[] = [];
    return {
      asked,
      near: { "../../schools/lakeside/landmarks/nearStart.ts": async () => { asked.push("near"); return nearStart; } },
      whole: { "../../schools/lakeside/landmarks/index.ts": async () => { asked.push("whole"); return whole; } },
      plan: async () => { asked.push("plan"); return plan; },
    };
  };

  it("are the near ones only where a visit starts, and the others when asked for", async () => {
    const given = parts();
    const first = await loadFirstLandmarks("lakeside", { isAtStart: true }, given);
    expect(first).toMatchObject({ ...plan, create: nearStart.create });
    expect(given.asked.toSorted()).toEqual(["near", "plan"]);
    expect(await first.rest?.()).toBe(whole);
  });

  it("are all of them at any other place, since any building may stand there", async () => {
    const given = parts();
    expect(await loadFirstLandmarks("lakeside", { isAtStart: false }, given)).toBe(whole);
    expect(given.asked).toEqual(["whole"]);
  });

  it("are all of them where no plan was written, as on a desk", async () => {
    expect(await loadFirstLandmarks("lakeside", { isAtStart: true }, { ...parts(), plan: undefined })).toBe(whole);
  });

  it("are all of them for a school that does not name the near ones", async () => {
    expect(await loadFirstLandmarks("lakeside", { isAtStart: true }, { ...parts(), near: {} })).toBe(whole);
  });
});
