import { Color, FrontSide } from "three";
import { describe, expect, it } from "vitest";
import { evenColorOf } from "./brickWork";
import { createTintedBrick } from "./tintedBrick";

describe("brick that takes the color of its house", () => {
  it("is white as a whole, so that the house keeps its own color", () => {
    const brick = createTintedBrick();
    const whole = evenColorOf(brick.look).multiply(brick.color);
    for (const channel of whole.toArray()) expect(channel).toBeCloseTo(1);
    expect(brick.vertexColors).toBe(true);
  });

  it("is not drawn from inside the house", () => {
    expect(createTintedBrick().side).toBe(FrontSide);
  });

  it("counts the mortar in the color of the whole wall", () => {
    const brick = { length: 0.2, course: 0.1 };
    const whole = evenColorOf({ tones: [{ color: 0x000000, share: 1 }], mortar: 0xffffff, brick, joint: 0.01 });
    expect(whole.r).toBeCloseTo(1 - 0.95 * 0.9);
    expect(whole).toBeInstanceOf(Color);
  });
});
