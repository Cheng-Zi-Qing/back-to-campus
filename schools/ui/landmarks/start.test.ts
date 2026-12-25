import { describe, expect, it } from "vitest";
import { landmarks } from "./index";
import { FIELD } from "./kinnickField";

describe("where a visitor first stands", () => {
  it("is on the Kinnick Stadium field, looking along it", () => {
    const start = landmarks.start;
    expect(start).toBeDefined();
    if (start === undefined) return;
    expect(Math.abs(start.x - FIELD.center.x)).toBeLessThan(FIELD.wide / 2);
    expect(Math.abs(start.z - FIELD.center.z)).toBeLessThan(FIELD.long / 2);
    expect(Math.abs(Math.sin(start.heading))).toBeLessThan(0.2);
  });
});
