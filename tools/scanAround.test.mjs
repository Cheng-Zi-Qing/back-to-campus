import { describe, expect, it } from "vitest";
import { picturesOf, scanAround } from "./scanAround.mjs";

describe("scanAround", () => {
  it("gives the command that prints the laser heights around a spot", () => {
    expect(scanAround("ui", { x: -52.9, y: 15.6, z: -342.4 })).toBe("pnpm scan:slice ui -57,-346,-49,-338 5,20 1");
  });
});

describe("picturesOf", () => {
  it("gives the command that photographs every fault from where it is seen", () => {
    const faults = [{ x: 1.04, y: 2, z: 3, view: [0.6, 0.5, -0.6] }, { x: 5, y: 6, z: 7, view: [0, 1, 0.1] }];
    expect(picturesOf("ui", faults, 10)).toBe('pnpm sights ui <folder> "p1=7.0,7.0,-3.0@1.0,2.0,3.0" "p2=5.0,16.0,8.0@5.0,6.0,7.0"');
  });
});
