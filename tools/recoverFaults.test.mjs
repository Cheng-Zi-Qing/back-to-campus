import { describe, expect, it } from "vitest";
import { gpuProcessOf, resetFaults } from "./recoverFaults.mjs";

const picture = (value, cells = 100) => Array.from({ length: cells * 3 }, () => value);

describe("a picture after the graphics process was reset", () => {
  it("passes when clouds and leaves moved a little", () => {
    expect(resetFaults(picture(120), [...picture(200, 4), ...picture(126, 96)])).toEqual([]);
  });

  it("reports lost leaves and lost light", () => {
    expect(resetFaults(picture(120), [...picture(10, 20), ...picture(120, 80)])).toHaveLength(1);
  });

  it("does not pass without pictures", () => {
    expect(resetFaults([], [])).toHaveLength(1);
  });
});

describe("the graphics process to end", () => {
  const line = (pid, home) => `  ${pid} /Applications/Chrome --type=gpu-process --user-data-dir=${home}`;

  it("is only the one of the test browser", () => {
    expect(gpuProcessOf([line(11, "/Users/me/chrome"), line(12, "/tmp/test")].join("\n"), "/tmp/test")).toBe(12);
  });

  it("is never guessed", () => {
    expect(() => gpuProcessOf(line(11, "/Users/me/chrome"), "/tmp/test")).toThrow();
  });
});
