import { describe, expect, it } from "vitest";
import { importSteadily } from "./importSteadily";

const brokenTimes = (times: number): Readonly<{ load: () => Promise<string>; calls: () => number }> => {
  let calls = 0;
  return {
    load: async () => {
      calls += 1;
      if (calls <= times) throw new TypeError(`try ${calls} failed`);
      return "module";
    },
    calls: () => calls,
  };
};

describe("importing a part of the program over a connection that breaks", () => {
  it("asks again after a pause that grows, and gives the module", async () => {
    const pauses: number[] = [];
    const { load, calls } = brokenTimes(2);
    expect(await importSteadily(load, async (milliseconds) => { pauses.push(milliseconds); })).toBe("module");
    expect(calls()).toBe(3);
    expect(pauses).toHaveLength(2);
    expect(pauses[1]).toBeGreaterThan(pauses[0] ?? Infinity);
  });

  it("does not wait when the first try works", async () => {
    const pauses: number[] = [];
    await importSteadily(brokenTimes(0).load, async (milliseconds) => { pauses.push(milliseconds); });
    expect(pauses).toEqual([]);
  });

  it("gives up in the end with the last reason", async () => {
    const { load, calls } = brokenTimes(Infinity);
    await expect(importSteadily(load, async () => undefined)).rejects.toThrow(/^try 4 failed$/);
    expect(calls()).toBe(4);
  });
});
