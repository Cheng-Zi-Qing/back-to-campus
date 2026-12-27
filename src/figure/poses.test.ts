import * as fc from "fast-check";
import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { boardRollOf, cycleMeters, DECK_TOP, footOfStep, kickingFoot, poseFlying, poseLeaping, poseRiding, poseStanding, poseWalking } from "./poses";
import { BONES, FOOT, JOINT, LEG, placesOf, turnsOf } from "./skeleton";
import type { Pose } from "./skeleton";

const LEVEL = { left: 0, right: 0 };
const KICK_SHARE = 0.42;
const share = () => fc.double({ min: 0, max: 0.999, noNaN: true });
const poses = fc.oneof(
  fc.record({ phase: share(), speed: fc.double({ min: 0, max: 2.2, noNaN: true }) }).map((step) => poseWalking({ ...step, groundUnder: LEVEL })),
  fc.record({ kick: share(), sideways: share(), speed: fc.double({ min: 0, max: 14, noNaN: true }), crouch: fc.double({ min: 0, max: 0.3, noNaN: true }), lean: fc.double({ min: -0.5, max: 0.5, noNaN: true }), seconds: share() }).map((ride) => poseRiding(ride, KICK_SHARE)),
  share().map((seconds) => poseFlying({ seconds: seconds * 60, swing: 0.2, sideSwing: 0 })),
  share().map(poseLeaping),
  share().map((seconds) => poseStanding({ seconds: seconds * 60, groundUnder: LEVEL })),
);
const kneeBend = (pose: Pose, side: "left" | "right"): number => new Vector3(0, -1, 0).applyQuaternion(pose.turns[`${side}Shin`]).z;

describe("the poses of the figure", () => {
  it("keep every bone as long as it is and turn no knee backward", () => {
    fc.assert(fc.property(poses, (pose) => {
      const at = placesOf(pose);
      for (const side of ["left", "right"] as const) {
        expect(at[`${side}Thigh`].distanceTo(at[`${side}Shin`])).toBeCloseTo(LEG.thigh, 5);
        expect(at[`${side}Shin`].distanceTo(at[`${side}Foot`])).toBeCloseTo(LEG.shin, 5);
        expect(kneeBend(pose, side)).toBeGreaterThan(-1e-3);
      }
      return BONES.every((bone) => Number.isFinite(pose.turns[bone].w));
    }));
  });

  it("keep the standing foot where it is on the ground while the body passes over it", () => {
    const cycle = cycleMeters(1.9);
    const soleOf = (phase: number): Vector3 => {
      const { ankle, turn } = footOfStep(phase, { cycle, side: "right" });
      return new Vector3(0, -JOINT.ankle, -FOOT.ball).applyQuaternion(turn).add(ankle);
    };
    const start = soleOf(0.2);
    for (const phase of [0.25, 0.35, 0.45, 0.55, 0.59]) {
      const now = soleOf(phase);
      expect(now.z - start.z).toBeCloseTo((phase - 0.2) * cycle, 2);
      expect(now.y).toBeCloseTo(0, 2);
    }
  });

  it("never put a foot below the ground, and reach it with each step", () => {
    const lowest = Array.from({ length: 100 }, (_, index) => {
      const { ankle, turn } = footOfStep(index / 100, { cycle: cycleMeters(1.9), side: "left" });
      return Math.min(...[FOOT.heel, -FOOT.ball].map((z) => new Vector3(0, -JOINT.ankle, z).applyQuaternion(turn).add(ankle).y));
    });
    expect(Math.min(...lowest)).toBeGreaterThan(-0.005);
    expect(lowest.filter((y) => y < 0.005).length).toBeGreaterThan(50);
  });

  it("walk without a jump from one cycle to the next", () => {
    const at = (phase: number) => placesOf(poseWalking({ phase, speed: 1.9, groundUnder: LEVEL }));
    for (let step = 0; step < 100; step++) {
      const [now, next] = [at(step / 100), at(((step + 1) % 100) / 100)];
      for (const bone of BONES) expect(now[bone].distanceTo(next[bone]), `${bone} at ${step}`).toBeLessThan(0.07);
    }
  });

  it("walk upright: the standing leg nearly straight, the swinging one well bent, the thigh behind the body at push-off", () => {
    const at = (percent: number) => {
      const { rightThigh, rightShin, rightFoot } = placesOf(poseWalking({ phase: percent / 100, speed: 1.9, groundUnder: LEVEL }));
      const [thigh, shin] = [rightShin.clone().sub(rightThigh), rightFoot.clone().sub(rightShin)];
      return { knee: (thigh.angleTo(shin) * 180) / Math.PI, thighBehind: thigh.z };
    };
    for (let percent = 0; percent <= 40; percent += 2) expect(at(percent).knee, `knee at ${percent}%`).toBeLessThan(25);
    const swinging = Math.max(...[65, 70, 75, 80].map((percent) => at(percent).knee));
    expect(swinging).toBeGreaterThan(50);
    expect(swinging).toBeLessThan(72);
    expect(at(48).thighBehind).toBeGreaterThan(0.03);
  });

  it("push the board with a foot on the ground, moving back as fast as the ground does", () => {
    const onGround = Array.from({ length: 200 }, (_, index) => ({ kick: index / 200, ...kickingFoot(index / 200, { speed: 5, share: KICK_SHARE }) })).filter(({ lift }) => lift === 0);
    const [first, last] = [onGround[0], onGround.at(-1)];
    expect(first?.kick).toBeGreaterThan(0);
    expect(last?.kick).toBeLessThan(KICK_SHARE);
    expect(((last?.z ?? 0) - (first?.z ?? 0)) / ((last?.kick ?? 0) - (first?.kick ?? 0))).toBeCloseTo(5, 0);
  });

  it("stand with both feet on the deck while rolling", () => {
    const at = placesOf(poseRiding({ kick: 0, sideways: 1, speed: 6, crouch: 0, lean: 0, seconds: 0 }, KICK_SHARE));
    for (const side of ["left", "right"] as const) expect(at[`${side}Foot`].y).toBeCloseTo(DECK_TOP + JOINT.ankle, 2);
    expect(at.leftFoot.z).toBeLessThan(at.rightFoot.z - 0.3);
  });

  it("keep both soles flat on the middle of the deck, however far the board leans", () => {
    const FLAT_PART = 0.255;
    fc.assert(fc.property(fc.double({ min: -0.52, max: 0.52, noNaN: true }), fc.double({ min: 0, max: 14, noNaN: true }), (lean, speed) => {
      const pose = poseRiding({ kick: 0, sideways: 1, speed, crouch: 0, lean, seconds: 0 }, KICK_SHARE);
      const [at, turned] = [placesOf(pose), turnsOf(pose)];
      const intoBoard = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -boardRollOf(lean));
      for (const side of ["left", "right"] as const) {
        const onBoard = (z: number): Vector3 => new Vector3(0, -JOINT.ankle, z).applyQuaternion(turned[`${side}Foot`]).add(at[`${side}Foot`]).applyQuaternion(intoBoard);
        const [middle, heel, toe] = [onBoard(-FOOT.middle), onBoard(FOOT.heel), onBoard(-FOOT.ball)];
        for (const { y } of [middle, heel, toe]) expect(Math.abs(y - DECK_TOP)).toBeLessThan(0.004);
        expect(Math.abs(middle.x)).toBeLessThan(0.01);
        expect(Math.max(Math.abs(heel.z), Math.abs(toe.z))).toBeLessThan(FLAT_PART);
      }
    }));
  });
});
