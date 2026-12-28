import { describe, expect, it } from "vitest";
import { sinksInto, treadsOf, followStretch, measureFall, measureJump, measurePace, physicsFaults, pushAgainst, walkInto, crownWidthAt, fliesThroughCrown } from "./physicsFaults.mjs";

const SPEED = 1.6;

function bodyIn({ isSolid = () => false, heightAt = () => 0, isGhost = false } = {}) {
  let here = { x: 0, y: 0, z: 0 };
  let speed = 0;
  let rising = 0;
  return {
    place({ x, z, y = heightAt(x, z) }) {
      [here, speed, rising] = [{ x, y, z }, 0, 0];
      return here;
    },
    step({ forward, heading, isJumping, isRunning, seconds }) {
      speed = isGhost ? forward * SPEED : speed + (forward * SPEED * (isRunning ? 3 : 1) - speed) * 0.15;
      const [x, z] = [here.x - Math.sin(heading) * speed * seconds, here.z - Math.cos(heading) * speed * seconds];
      const floor = heightAt(x, z);
      if (!isGhost && isJumping && here.y <= floor) rising = 3;
      rising -= 9.81 * seconds;
      const y = isGhost ? floor : Math.max(floor, here.y + rising * seconds);
      if (y === floor) rising = Math.max(0, rising);
      here = !isGhost && isSolid(x, z) ? { ...here, y } : { x, y, z };
      return here;
    },
  };
}
const round = (radius) => (x, z) => Math.hypot(x, z) < radius;
const fine = { pushes: [], pace: { speed: 1.6, startShare: 0.1, stop: 0.2 }, jump: { rise: 0.45, landed: true }, fall: 0.78, ledges: { jumped: 0, tried: 9 }, hills: { climbed: 0, tried: 9 }, stuck: [], stepMs: 0.1 };

describe("a body that walks the campus", () => {
  it("sees whether a post stops it", () => {
    expect(pushAgainst(bodyIn({ isSolid: round(0.6) }), { x: 0, z: 0, radius: 0.3 })).toBe(false);
    expect(pushAgainst(bodyIn({ isGhost: true }), { x: 0, z: 0, radius: 0.3 })).toBe(true);
  });

  it("measures pace, jump and fall of a body with weight and of a ghost", () => {
    const pace = measurePace(bodyIn(), { x: 0, z: 0 });
    expect(pace.speed).toBeCloseTo(SPEED, 1);
    expect(pace.startShare).toBeLessThan(0.3);
    expect(measurePace(bodyIn({ isGhost: true }), { x: 0, z: 0 }).startShare).toBeCloseTo(1);
    expect(measureJump(bodyIn(), { x: 0, z: 0 }).rise).toBeGreaterThan(0.3);
    expect(measureJump(bodyIn({ isGhost: true }), { x: 0, z: 0 }).rise).toBe(0);
    expect(measureFall(bodyIn(), { x: 0, z: 0 })).toBeCloseTo(0.78, 1);
  });

  it("notices a sudden lift onto an edge", () => {
    const edge = (x) => (x > 1 ? 1 : 0);
    expect(walkInto(bodyIn({ heightAt: edge }), { from: { x: 0, z: 0 }, to: { x: 2, z: 0 } }).jump).toBeCloseTo(1);
  });

  it("goes around a post on the way and reports a wall it cannot pass", () => {
    const stretch = { from: [-5, 0], to: [5, 0] };
    expect(followStretch(bodyIn({ isSolid: round(0.6) }), stretch)).toBeUndefined();
    expect(followStretch(bodyIn({ isSolid: (x) => x > 0 }), stretch)).toBeDefined();
  });

  it("passes a sound body and names each fault of a ghost", () => {
    expect(physicsFaults(fine)).toEqual([]);
    const faults = physicsFaults({ ...fine, pushes: [{ what: "trees", through: 200, tried: 200 }], pace: { speed: 3.2, startShare: 1, stop: 0 }, jump: { rise: 0, landed: true }, fall: Number.POSITIVE_INFINITY, ledges: { jumped: 4, tried: 9 }, hills: { climbed: 5, tried: 9 }, stuck: [{ x: 1, z: 2 }], stepMs: 2 });
    expect(faults).toHaveLength(10);
    expect(faults[0]).toBe("walks right through 200 of 200 trees");
  });

  it("knows a flight through leaves from one over the narrow top of a tree", () => {
    const ring = (y, wide) => Array.from({ length: 10 }, (_, step) => [Math.cos((step * Math.PI) / 5) * wide, y, Math.sin((step * Math.PI) / 5) * wide]);
    const crown = { x: 0, z: 0, radius: 4, corners: () => [...ring(2, 4), ...ring(10, 0)] };
    expect(crownWidthAt(crown, 6)).toBeCloseTo(2);
    const flyerAt = (height) => {
      let here = { x: 0, y: 0, z: 0 };
      return { spot: () => here, goTo: ({ x, z }) => { here = { x, y: 0, z }; }, step: ({ up, forward }) => (here = { ...here, y: forward > 0 ? height : here.y + up * 0.1, z: here.z - forward * 0.5 }) };
    };
    expect(fliesThroughCrown(flyerAt(3), { crown, groundAt: () => 0, turn: 0 })).toBe(true);
    expect(fliesThroughCrown(flyerAt(12), { crown, groundAt: () => 0, turn: 0 })).toBe(false);
  });
});

describe("standing on what is drawn", () => {
  const face = Float32Array.from([-1, 0.5, -1, -1, 0.5, 1, 1, 0.5, 1, 1, 0.5, 1, 1, 0.5, -1, -1, 0.5, -1]);
  const treads = treadsOf({ corners: face }, () => 0);

  it("finds level faces low over the ground", () => {
    expect(treads.map(({ y }) => y)).toEqual([0.5, 0.5]);
    expect(treadsOf({ corners: face }, () => -5)).toEqual([]);
  });

  it("follows a sloping platform instead of the height of its middle", () => {
    const ramp = Float32Array.from([-1, 0.2, -4, -1, 0.8, 4, 1, 0.8, 4]);
    const [tread] = treadsOf({ corners: ramp }, () => 0);
    expect(sinksInto(bodyIn({ heightAt: (_, z) => 0.5 + z * 0.075 }), tread, 0)).toBe(false);
  });

  it("reports feet inside a step, and not feet on it or in front of it", () => {
    const isUnder = (x, z) => Math.abs(x) < 1 && Math.abs(z) < 1;
    expect(sinksInto(bodyIn(), treads[0], 0)).toBe(true);
    expect(sinksInto(bodyIn({ heightAt: (x, z) => (isUnder(x, z) ? 0.5 : 0) }), treads[0], 0)).toBe(false);
    expect(sinksInto(bodyIn({ isSolid: isUnder }), treads[0], 0)).toBe(false);
  });
});
