import { describe, expect, it } from "vitest";
import { cycleMeters, poseWalking } from "./poses";
import { placesOf } from "./skeleton";

const PACE = 1.88;
const PERCENT = Array.from({ length: 100 }, (_, index) => index);
const degrees = (radians: number): number => (radians * 180) / Math.PI;
const jointsAt = (percent: number, speed = PACE) => {
  const pose = poseWalking({ phase: (percent % 100) / 100, speed, groundUnder: { left: 0, right: 0 } });
  const { rightThigh, rightShin, rightFoot } = placesOf(pose);
  const [thigh, shin] = [rightShin.clone().sub(rightThigh), rightFoot.clone().sub(rightShin)];
  return { hip: degrees(Math.atan2(-thigh.z, -thigh.y)), knee: degrees(thigh.angleTo(shin)), height: pose.hips.y };
};
const peakOf = (values: readonly number[]): number => values.indexOf(Math.max(...values));

describe("the walk beside measured walkers", () => {
  const steps = PERCENT.map((percent) => jointsAt(percent));

  it("takes long steps at an easy beat, not many short ones", () => {
    const perMinute = (speed: number): number => (speed / cycleMeters(speed)) * 120;
    expect(perMinute(1.4)).toBeGreaterThan(100);
    expect(perMinute(1.4)).toBeLessThan(122);
    expect(perMinute(PACE)).toBeGreaterThan(115);
    expect(perMinute(PACE)).toBeLessThan(150);
  });

  it("swings the thigh some 25 degrees before and 10 to 20 behind the upright", () => {
    const hips = steps.map(({ hip }) => hip);
    expect(Math.max(...hips)).toBeGreaterThan(20);
    expect(Math.max(...hips)).toBeLessThan(34);
    expect(Math.min(...hips)).toBeLessThan(-8);
    expect(Math.min(...hips)).toBeGreaterThan(-24);
  });

  it("lands on a straight knee, gives under the weight and bends most early in the swing", () => {
    const knees = steps.map(({ knee }) => knee);
    expect(knees[0]).toBeLessThan(15);
    const loaded = Math.max(...knees.slice(6, 24));
    expect(loaded).toBeGreaterThan(14);
    expect(loaded).toBeLessThan(26);
    expect(Math.min(...knees.slice(28, 45))).toBeLessThan(10);
    expect(peakOf(knees)).toBeGreaterThan(65);
    expect(peakOf(knees)).toBeLessThan(77);
    expect(Math.max(...knees)).toBeGreaterThan(53);
    expect(Math.max(...knees)).toBeLessThan(70);
  });

  it.each([0.8, 1.4, PACE, 2.4])("never jerks at %d m/s: no joint jumps and the body rises and sinks in one soft wave", (speed) => {
    const all = PERCENT.map((percent) => jointsAt(percent, speed));
    const change = (pick: (step: (typeof all)[number]) => number): readonly number[] => all.map((step, index) => pick(all[(index + 1) % 100] ?? step) - pick(step));
    for (const name of ["knee", "hip"] as const) {
      const turned = change((step) => step[name]);
      turned.forEach((turn, index) => {
        expect(Math.abs(turn), `${name} at ${index}%`).toBeLessThan(6.2);
        expect(Math.abs(turn - (turned.at(index - 1) ?? 0)), `${name} jerks at ${index}%`).toBeLessThan(3.8);
      });
    }
    change(({ height }) => height).forEach((rise, index) => { expect(Math.abs(rise), `height at ${index}%`).toBeLessThan(0.0042); });
  });
});
