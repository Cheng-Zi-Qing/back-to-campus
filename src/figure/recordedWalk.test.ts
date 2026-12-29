import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import clip from "./clips/walk.json";
import { createRecordedWalk } from "./recordedWalk";
import { FOOT, JOINT, placesOf, turnsOf } from "./skeleton";

const LEVEL = { left: 0, right: 0 };
const TICK = 1 / 60;
const LOOP_SECONDS = 8;
const DEGREES = 180 / Math.PI;

const walkAt = (speed: number) => {
  const walk = createRecordedWalk();
  return Array.from({ length: LOOP_SECONDS / TICK }, () => {
    const pose = walk({ moved: speed * TICK, speed, groundUnder: LEVEL });
    const [at, turned] = [placesOf(pose), turnsOf(pose)];
    const thigh = at.rightShin.clone().sub(at.rightThigh);
    const sole = [FOOT.heel, -FOOT.ball].map((z) => new Vector3(0, -JOINT.ankle, z).applyQuaternion(turned.rightFoot).add(at.rightFoot));
    return { knee: thigh.angleTo(at.rightFoot.clone().sub(at.rightShin)) * DEGREES, height: pose.hips.y, sole };
  });
};

describe("the walk recorded from a person", () => {
  it("names where it comes from, as its license asks", () => {
    expect(clip.credit.from).toContain("ACCAD");
    expect(clip.credit.license).toBe("CC BY 3.0");
  });

  it.each([1.25, 1.9])("keeps the foot on the ground without sliding at %d m/s", (speed) => {
    const steps = walkAt(speed);
    const slides = steps.slice(1).flatMap(({ sole }, index) => sole.map((spot, end) => ({ spot, before: steps[index]?.sole[end] ?? spot })))
      .filter(({ spot, before }) => spot.y < 0.004 && before.y < 0.004).map(({ spot, before }) => Math.abs(spot.z - before.z - speed * TICK) / TICK);
    expect(slides.length).toBeGreaterThan(steps.length * 0.4);
    expect(slides.toSorted((one, other) => one - other)[Math.floor(slides.length * 0.9)]).toBeLessThan(0.25);
    expect(Math.min(...steps.flatMap(({ sole }) => sole.map(({ y }) => y)))).toBeGreaterThan(-0.015);
  });

  it.each([1.25, 1.9])("stands on a leg that is nearly straight and moves without a jerk at %d m/s", (speed) => {
    const steps = walkAt(speed);
    expect(Math.min(...steps.map(({ knee }) => knee))).toBeLessThan(15);
    expect(Math.max(...steps.map(({ knee }) => knee))).toBeGreaterThan(55);
    steps.slice(1).forEach(({ knee, height }, index) => {
      expect(Math.abs(knee - (steps[index]?.knee ?? knee)), `knee at ${index}`).toBeLessThan(11);
      expect(Math.abs(height - (steps[index]?.height ?? height)), `height at ${index}`).toBeLessThan(speed * 0.0046);
    });
  });

  it("takes no two steps alike", () => {
    const tops = walkAt(1.25).map(({ knee }) => knee).filter((knee, index, all) => knee > 50 && knee > (all[index - 1] ?? 0) && knee >= (all[index + 1] ?? 0));
    expect(new Set(tops.map((top) => top.toFixed(1))).size).toBeGreaterThanOrEqual(clip.strides);
  });
});
