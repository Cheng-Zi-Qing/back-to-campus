import { BoxGeometry } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { signSightFaults } from "./signSight";

const SIGN = { building: 1, x: 0, z: 0, facing: [0, 1], title: "Hall", address: null, scale: 1 } as const;
const box = ({ wide, high, deep, at }: Readonly<{ wide: number; high: number; deep: number; at: readonly [number, number, number] }>): BufferGeometry =>
  new BoxGeometry(wide, high, deep).translate(...at);
const faultsBeside = (...walls: readonly BufferGeometry[]): readonly string[] => signSightFaults({ signs: [SIGN], walls, groundAt: () => 0 });

describe("signs and low walls", () => {
  it("passes a sign that stands free", () => {
    expect(faultsBeside(box({ wide: 6, high: 1, deep: 0.35, at: [0, 0.5, -2] }))).toEqual([]);
  });

  it("reports a wall that runs through the sign", () => {
    expect(faultsBeside(box({ wide: 6, high: 1.2, deep: 0.35, at: [0, 0.6, 0.1] }))[0]).toMatch(/^Hall.*0\.0,0\.0/);
  });

  it("reports a wall that cuts the sign crosswise", () => {
    expect(faultsBeside(box({ wide: 0.35, high: 1.2, deep: 6, at: [0.2, 0.6, 0] }))).toHaveLength(1);
  });

  it("reports a wall just in front that hides the lettering", () => {
    expect(faultsBeside(box({ wide: 6, high: 1.2, deep: 0.35, at: [0, 0.6, 0.9] }))).toHaveLength(1);
  });

  it("lets a sign show over a wall lower than its lettering", () => {
    expect(faultsBeside(box({ wide: 6, high: 0.6, deep: 0.35, at: [0, 0.3, 0.9] }))).toEqual([]);
  });
});
