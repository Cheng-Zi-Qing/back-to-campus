import * as fc from "fast-check";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Motion } from "../walk/travel";
import { createBody } from "./body";
import { createMovement, easedToward } from "./movement";

const TICK = 1 / 60;
const FOOT_STEPS_AT_MOST = 0.1;
const ON_THE_BOARD: Motion = { way: "board", hasBoard: true, velocity: { x: 0, y: 0, z: -6 }, thrust: { x: 0, y: 9.81, z: 0 }, kick: 0, isGrounded: true, landedAt: 0 };

describe("a change from one move to another", () => {
  it.each([0.15, 0.3, 0.45, 0.6, 0.8])("does not throw the kicking leg when the ground ends at %s of a kick", (left) => {
    const [body, move] = [createBody(), createMovement(() => 0, "recorded")];
    const footAfter = (motion: Motion): Vector3 => {
      body.take(move({ motion, spot: { x: 0, y: 0, z: 0 }, heading: 0, seconds: TICK }).pose);
      body.mesh.updateMatrixWorld(true);
      return body.bones.rightFoot.getWorldPosition(new Vector3());
    };
    for (let tick = 0; tick < 120; tick++) footAfter({ ...ON_THE_BOARD, kick: left });
    const kicking = footAfter({ ...ON_THE_BOARD, kick: left });
    const leaving = footAfter({ ...ON_THE_BOARD, kick: 0, isGrounded: false });
    expect(leaving.distanceTo(kicking)).toBeLessThan(FOOT_STEPS_AT_MOST);
  });

  it("starts softly, never overshoots and arrives", () => {
    fc.assert(fc.property(fc.double({ min: 4, max: 20, noNaN: true }), fc.integer({ min: 30, max: 144 }), (quick, perSecond) => {
      const seconds = 1 / perSecond;
      const first = easedToward({ at: 0, pace: 0 }, 1, { quick, seconds });
      expect(first.at).toBeLessThan(quick * seconds);
      let now = first;
      for (let tick = 0; tick < perSecond * 4; tick++) {
        now = easedToward(now, 1, { quick, seconds });
        expect(now.at).toBeLessThanOrEqual(1 + 1e-9);
      }
      expect(now.at).toBeGreaterThan(0.999);
    }));
  });
});
