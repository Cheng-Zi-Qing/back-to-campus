import { describe, expect, it } from "vitest";
import { remembered } from "./remembered";

describe("a remembered plan", () => {
  it("is worked out once for the same things and again for others", () => {
    const asked: number[] = [];
    const plan = remembered((lines: readonly number[], scale: number) => { asked.push(scale); return lines.length * scale; });
    const lines = [1, 2, 3];
    expect([plan(lines, 2), plan(lines, 2), plan(lines, 3), plan([1], 2)]).toEqual([6, 6, 9, 2]);
    expect(asked).toEqual([2, 3, 2]);
  });
});
