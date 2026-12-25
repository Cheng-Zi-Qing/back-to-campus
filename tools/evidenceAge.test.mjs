import { describe, expect, it } from "vitest";
import { newestYear, oldViews } from "./evidenceAge.mjs";

describe("oldViews", () => {
  it("lists every view of a sentence that rests on an old picture", () => {
    expect(oldViews("北面 41.65848,-91.54524 朝 185 度（2025-08）；南面 41.65802,-91.54539 朝 10 度、41.65803,-91.54499 朝 0 度（2015-10）", 2026)).toEqual([
      { year: 2015, spot: "41.65802,-91.54539", heading: 10 },
      { year: 2015, spot: "41.65803,-91.54499", heading: 0 },
    ]);
  });

  it("accepts an old picture when the text says that nothing newer exists", () => {
    expect(oldViews("南面 41.65802,-91.54539 朝 10 度（2015-10，没有更新的）", 2026)).toEqual([]);
  });

  it("says nothing about a view without a date or a date without a view", () => {
    expect(oldViews("41.65802,-91.54539 朝 10 度；建成于 1951 年；校报照片 2015-10", 2026)).toEqual([]);
  });

  it("measures age from the newest picture anywhere in the evidence", () => {
    expect(newestYear(["街景 2015-10", "卫星图 2026 年查看"])).toBe(2026);
  });
});
