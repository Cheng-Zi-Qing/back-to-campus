import { describe, expect, it } from "vitest";
import { APPROVED_STONE_TUNING, parseStoneTuning } from "./stoneTuning";

describe("parseStoneTuning", () => {
  it("reads back a saved tuning unchanged", () => {
    expect(parseStoneTuning(JSON.stringify(APPROVED_STONE_TUNING))).toEqual(APPROVED_STONE_TUNING);
  });
  it.each(["", "not json", "{}", '{"grainSize":1}', '{"grainSize":9,"grainDepth":1}', '{"grainSize":1,"grainDepth":-1}'])("rejects %j", (text) => {
    expect(parseStoneTuning(text)).toBeNull();
  });
});
