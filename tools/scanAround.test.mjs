import { describe, expect, it } from "vitest";
import { scanAround } from "./scanAround.mjs";

describe("scanAround", () => {
  it("gives the command that prints the laser heights around a spot", () => {
    expect(scanAround("ui", { x: -52.9, y: 15.6, z: -342.4 })).toBe("pnpm scan:slice ui -57,-346,-49,-338 5,20 1");
  });
});
