import { Color, FrontSide } from "three";
import { BrickWork, evenColorOf } from "./brickWork";
import type { BrickLook } from "./brickWork";

const ORDINARY: BrickLook = {
  mortar: 0xa88d7e,
  tones: [{ color: 0x94614e, share: 4 }, { color: 0x996753, share: 3 }, { color: 0x8e5a49, share: 3 }, { color: 0x855247, share: 1 }],
};

export function createTintedBrick(): BrickWork {
  const { r, g, b } = evenColorOf(ORDINARY);
  const brick = new BrickWork(ORDINARY);
  brick.vertexColors = true;
  brick.side = FrontSide;
  brick.color = new Color().setRGB(1 / r, 1 / g, 1 / b);
  return brick;
}
