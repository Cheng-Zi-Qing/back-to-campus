import { describe, expect, it } from "vitest";
import { shareDarker } from "./lateShadows";

const gray = (...values: readonly number[]): Uint8Array => Uint8Array.from(values.flatMap((value) => [value, value, value, 255]));

describe("shadows that come only when one walks nearer", () => {
  it("counts what turns darker", () => {
    expect(shareDarker(gray(200, 200, 200, 200), gray(200, 120, 200, 200))).toBe(0.25);
  });

  it("does not count noise or what turns brighter", () => {
    expect(shareDarker(gray(100, 100), gray(95, 180))).toBe(0);
  });
});
