import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BOARD, CHANGE, FOOT, HAWK } from "./limits";
import { levelSpeed, nextMotion, RESTING, UNTOUCHED } from "./motion";
import type { Movement } from "./motion";
import { MAY_FOLLOW, WAYS } from "./ways";
import type { Contact, Intent } from "./ways";

const TICK = 1 / 60;
const idle: Intent = { forward: 0, right: 0, up: 0, heading: 0, pitch: 0, isFast: false, isJumping: false, transforms: false };
const running: Intent = { ...idle, forward: 1, isFast: true };
const ground: Contact = { ...UNTOUCHED, isGrounded: true };
const falling: Contact = { ...UNTOUCHED, airborneFor: 1 };
const goFor = (seconds: number, { from = RESTING, intent = running, contact = ground }: Readonly<{ from?: Movement; intent?: Intent; contact?: Contact }> = {}): Movement =>
  Array.from({ length: Math.round(seconds / TICK) }).reduce<Movement>((movement) => nextMotion(movement, intent, contact, TICK), from);
const speedOf = ({ velocity }: Movement): number => levelSpeed(velocity);
const rolling = (speed: number, more: Partial<Movement> = {}): Movement => ({ ...RESTING, way: "board", since: 1, hasBoard: true, velocity: { x: 0, y: 0, z: -speed }, ...more });
const changesIn = (seconds: number, contact: Contact, intent = running): number => {
  const ways = Array.from({ length: Math.round(seconds / TICK) }).reduce<readonly Movement[]>((passed) => [...passed, nextMotion(passed.at(-1) ?? RESTING, intent, contact, TICK)], []).map(({ way }) => way);
  return ways.filter((way, index) => index > 0 && way !== ways[index - 1]).length;
};

describe("going fast", () => {
  it("is done on the board where one can roll", () => {
    const movement = goFor(6);
    expect(movement.way).toBe("board");
    expect(speedOf(movement)).toBeGreaterThan(5);
  });

  it("goes on on foot, board in hand, where the board does not climb", () => {
    const movement = goFor(6, { contact: { ...ground, rise: 0.4 } });
    expect(movement.way).toBe("foot");
    expect(speedOf(movement)).toBeGreaterThan(1);
  });

  it("does not hop on and off on an even hill, nor pressed against a wall", () => {
    expect(changesIn(5, { ...ground, rise: 0.12 })).toBeLessThanOrEqual(1);
    expect(changesIn(5, { ...ground, isAgainstWall: true })).toBe(0);
  });

  it("is waded, not ridden", () => {
    expect(goFor(1, { contact: { ...ground, depth: 0.5 } }).way).toBe("foot");
  });
});

describe("the board", () => {
  it("does not appear without a way to go", () => {
    expect(goFor(2, { intent: { ...idle, isFast: true } }).way).toBe("foot");
  });

  it("is braked straight ahead while one only looks around", () => {
    const { velocity, way } = goFor(0.5, { from: rolling(8), intent: { ...idle, isFast: true, heading: 2 } });
    expect(way).toBe("board");
    expect(velocity.x).toBeCloseTo(0, 5);
    expect(velocity.z).toBeLessThan(-3);
    expect(velocity.z).toBeGreaterThan(-6);
  });

  it.each([["nothing else", 0], ["a side key", 1]])("stops soon when the forward key is let go, with the fast key and %s still held", (_, right) => {
    const SOON_SECONDS = 2.5;
    expect(speedOf(goFor(SOON_SECONDS, { from: rolling(13), intent: { ...idle, isFast: true, right } }))).toBeLessThan(FOOT.walk + 0.01);
    expect(goFor(SOON_SECONDS, { from: rolling(13), intent: { ...idle, isFast: true, right } }).way).toBe("foot");
  });

  it("is braked by a foot when the fast key is let go, and left at walking pace", () => {
    const braked = goFor(1, { from: rolling(10), intent: { ...idle, forward: 1 } });
    expect(braked.way).toBe("board");
    expect(speedOf(braked)).toBeLessThan(7);
    expect(goFor(3, { from: rolling(10), intent: { ...idle, forward: 1 } }).way).toBe("foot");
  });

  it.each([["on the flat", 0], ["down a ramp", -0.1]])("stops soon %s when every key is let go at full speed", (_, rise) => {
    const SOON_SECONDS = 2.5;
    expect(speedOf(goFor(SOON_SECONDS, { from: rolling(13), intent: idle, contact: { ...ground, rise } }))).toBe(0);
  });

  it("does not roll on for ever with only the fast key held", () => {
    expect(speedOf(goFor(9, { from: rolling(13), intent: { ...idle, isFast: true } }))).toBe(0);
  });

  it("brakes into a sharp turn before the next kick", () => {
    const turning = goFor(0.5, { from: rolling(12), intent: { ...running, heading: Math.PI } });
    expect(speedOf(turning)).toBeLessThan(11);
    const { velocity } = goFor(6, { from: rolling(12), intent: { ...running, heading: Math.PI } });
    expect(velocity.z).toBeGreaterThan(8);
  });

  it.each([["a hard bump", { bump: CHANGE.bumpThrowsOff + 1 }], ["stairs", { isOnStairs: true }], ["water", { depth: 0.2 }]])("is left at once at %s", (_, touched) => {
    expect(nextMotion(rolling(8), running, { ...ground, ...touched }, TICK).way).toBe("foot");
  });

  it("comes along in a jump and is landed on, but not after a deep fall", () => {
    const up = nextMotion(rolling(8), { ...running, isJumping: true }, ground, TICK);
    expect(up).toMatchObject({ way: "air", hasBoard: true });
    expect(up.velocity.y).toBe(FOOT.jump);
    const flying = goFor(0.4, { from: up, contact: falling });
    expect(speedOf(flying)).toBeCloseTo(8, 5);
    expect(nextMotion(flying, running, { ...ground, landedAt: 3 }, TICK).way).toBe("board");
    expect(nextMotion(flying, running, { ...ground, landedAt: 9 }, TICK).way).toBe("foot");
  });
});

describe("becoming a hawk", () => {
  const change = { ...running, transforms: true };

  it.each([1, 5, 60])("never comes from the jump key, held for %s ticks", (ticks) => {
    const ways = Array.from({ length: ticks }).reduce<readonly Movement[]>((passed) => [...passed, nextMotion(passed.at(-1) ?? RESTING, { ...idle, up: 1, isJumping: true }, passed.length % 20 === 0 ? ground : falling, TICK)], []);
    expect(ways.map(({ way }) => way)).not.toContain("hawk");
  });

  it("keeps the speed one had, both ways", () => {
    const hawk = nextMotion(rolling(10), change, ground, TICK);
    expect(hawk.way).toBe("hawk");
    expect(speedOf(hawk)).toBeGreaterThan(9.5);
    expect(hawk.velocity.y).toBeGreaterThan(HAWK.lift - 0.5);
    const person = nextMotion({ ...hawk, velocity: { x: 0, y: 0, z: -20 } }, change, falling, TICK);
    expect(person).toMatchObject({ way: "air", hasBoard: true });
    expect(speedOf(person)).toBeCloseTo(20, 5);
  });

  const landing = (speed: number): Movement => ({ ...RESTING, way: "hawk", since: 3, velocity: { x: 0, y: -1, z: -speed } });
  it("lands on the feet when slow, rolling when fast, and skims the ground when too fast", () => {
    const down = { ...idle, up: -1 };
    expect(nextMotion(landing(1), down, ground, TICK).way).toBe("foot");
    expect(nextMotion(landing(9), down, ground, TICK).way).toBe("board");
    const skimming = nextMotion(landing(30), { ...down, isFast: true, forward: 1 }, ground, TICK);
    expect(skimming.way).toBe("hawk");
    expect(speedOf(skimming)).toBeLessThan(30);
  });

  it("skims over water and stays a hawk until asked, then falls in", () => {
    const over = { ...ground, isOverWater: true };
    expect(goFor(3, { from: landing(2), intent: { ...idle, up: -1 }, contact: over }).way).toBe("hawk");
    const person = nextMotion(landing(2), { ...idle, transforms: true }, over, TICK);
    expect(person.way).toBe("air");
    expect(nextMotion(person, idle, { ...falling, depth: 1 }, TICK).way).toBe("water");
  });
});

describe("whatever one does", () => {
  const share = fc.constantFrom(-1, 0, 1);
  const intents = fc.record({ forward: share, right: share, up: share, heading: fc.double({ min: -3, max: 3, noNaN: true }), pitch: fc.double({ min: -1.5, max: 1.5, noNaN: true }), isFast: fc.boolean(), isJumping: fc.boolean(), transforms: fc.boolean() });
  const contacts = fc.record({
    isGrounded: fc.boolean(), airborneFor: fc.constantFrom(0, 0.05, 0.5), rise: fc.double({ min: -0.6, max: 0.6, noNaN: true }), depth: fc.constantFrom(0, 0, 0, 0.2, 1), isOnGrass: fc.boolean(), isOverWater: fc.boolean(),
    bump: fc.constantFrom(0, 0, 0, 5), isAgainstWall: fc.boolean(), isOnStairs: fc.boolean(), landedAt: fc.constantFrom(0, 2, 9),
  });
  const moments = fc.array(fc.tuple(intents, contacts, fc.integer({ min: 1, max: 30 })), { minLength: 1, maxLength: 25 });
  const strongest = Math.max(HAWK.boost, BOARD.kickPush + BOARD.gravity + BOARD.brake, FOOT.stop) + 25;

  it("only allowed changes happen, speed goes on without a jump, and a ground way lasts", () => {
    fc.assert(fc.property(moments, (passed) => {
      let movement = RESTING;
      for (const [intent, contact, ticks] of passed) {
        for (let tick = 0; tick < ticks; tick++) {
          const asked = { ...intent, transforms: intent.transforms && tick === 0, isJumping: intent.isJumping && tick === 0 };
          const next = nextMotion(movement, asked, contact, TICK);
          if (next.way !== movement.way && !MAY_FOLLOW[movement.way].includes(next.way)) return false;
          if (next.way === "hawk" && movement.way !== "hawk" && !asked.transforms) return false;
          if (next.way === "board" && movement.way === "foot" && movement.since < CHANGE.settledAfter) return false;
          if (Math.hypot(next.velocity.x - movement.velocity.x, next.velocity.z - movement.velocity.z) > strongest * TICK) return false;
          movement = next;
        }
      }
      return WAYS.includes(movement.way);
    }), { numRuns: 400 });
  });
});
