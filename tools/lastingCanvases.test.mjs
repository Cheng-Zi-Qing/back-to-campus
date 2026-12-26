import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("makes no texture straight from a canvas: a reset of the graphics process empties every canvas", () => {
  const forgetful = globSync("src/**/*.ts").filter((file) => !file.endsWith(".test.ts") && readFileSync(file, "utf8").includes("new CanvasTexture("));
  expect(forgetful).toEqual([]);
});
