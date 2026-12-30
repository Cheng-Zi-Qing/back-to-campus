import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { BOARD } from "../motion/limits";
import { createBody } from "./body";
import { poseRiding } from "./poses";

const MOMENTS = 80;
const HARDEST = 1.6 * BOARD.gravity;
const DEEPEST = 0.16;

describe("the body of the person who kicks", () => {
  it.each([2, 4, 6, 9, 13])("falls no faster than gravity pulls and is not jerked up at %s m/s", (speed) => {
    const body = createBody();
    const heights = Array.from({ length: MOMENTS }, (_, moment) => {
      body.take(poseRiding({ kick: moment / MOMENTS, speed, sideways: 0, crouch: 0, lean: 0, seconds: 0 }, BOARD.kickShare));
      body.mesh.updateMatrixWorld(true);
      return body.bones.hips.getWorldPosition(new Vector3()).y;
    });
    const step = BOARD.kickSeconds / MOMENTS;
    const pulls = heights.map((height, moment) => ((heights[(moment + 1) % MOMENTS] ?? 0) - 2 * height + (heights.at(moment - 1) ?? 0)) / step ** 2);
    expect(-Math.min(...pulls)).toBeLessThan(BOARD.gravity);
    expect(Math.max(...pulls)).toBeLessThan(HARDEST);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(DEEPEST);
  });
});
