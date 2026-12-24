import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { createSkater, SKATE_TUNING, stepSkater } from "./skaterPhysics";
import type { SkaterEvent, SkaterInput, SkaterState, Terrain, TrickName } from "./skaterPhysics";

const FRAME_SECONDS = 1 / 60;
const IDLE: SkaterInput = { push: false, brake: false, steer: 0, jumpHeld: false, trick: null };
const FLAT: Terrain = { surfaceAt: () => ({ kind: "ground", height: 0 }) };
const ORIGIN = { x: 0, y: 0, z: 0 };

type Run = Readonly<{ state: SkaterState; events: readonly SkaterEvent[] }>;

function run(start: SkaterState, inputs: readonly SkaterInput[], terrain: Terrain = FLAT): Run {
  return inputs.reduce<Run>(
    (previous, input) => {
      const next = stepSkater({ state: previous.state, input, dtSeconds: FRAME_SECONDS, terrain });
      return { state: next.state, events: [...previous.events, ...next.events] };
    },
    { state: start, events: [] },
  );
}

const hold = (input: Partial<SkaterInput>, seconds: number): SkaterInput[] =>
  Array.from({ length: Math.round(seconds / FRAME_SECONDS) }, () => ({ ...IDLE, ...input }));

const skater = () => createSkater({ position: ORIGIN, heading: 0 });
const eventTypes = (events: readonly SkaterEvent[]) => events.map((event) => event.type);

describe("rolling", () => {
  it("accelerates north when pushing with heading 0, up to the push limit", () => {
    const { state } = run(skater(), hold({ push: true }, 5));
    expect(state.speed).toBeLessThanOrEqual(SKATE_TUNING.maxPushSpeed);
    expect(state.speed).toBeGreaterThan(SKATE_TUNING.maxPushSpeed * 0.9);
    expect(state.position.z).toBeLessThan(-10);
    expect(state.position.x).toBeCloseTo(0);
  });

  it("coasts to a stop without input", () => {
    const { state } = run({ ...skater(), speed: 3 }, hold({}, 20));
    expect(state.speed).toBe(0);
  });

  it("brakes faster than it coasts", () => {
    const moving = { ...skater(), speed: 8 };
    expect(run(moving, hold({ brake: true }, 0.5)).state.speed).toBeLessThan(
      run(moving, hold({}, 0.5)).state.speed,
    );
  });

  it("steering left turns towards the west", () => {
    const { state } = run({ ...skater(), speed: 6 }, hold({ steer: 1 }, 0.5));
    expect(state.heading).toBeGreaterThan(0);
    expect(state.position.x).toBeLessThan(0);
  });

  it("stops at a solid obstacle", () => {
    const wall: Terrain = {
      surfaceAt: (_x, z) => (z < -5 ? { kind: "solid" } : { kind: "ground", height: 0 }),
    };
    const { state } = run(skater(), hold({ push: true }, 4), wall);
    expect(state.position.z).toBeGreaterThanOrEqual(-5);
  });
});

describe("jumping", () => {
  it("takes off when the jump key is released and lands again", () => {
    const { state, events } = run(skater(), [...hold({ jumpHeld: true }, 0.3), ...hold({}, 2)]);
    expect(eventTypes(events)).toEqual(["jumped", "landed"]);
    expect(state.mode).toBe("rolling");
    expect(state.position.y).toBe(0);
  });

  it("goes higher after a longer charge", () => {
    const peak = (chargeSeconds: number) => {
      const airborne = run(skater(), [...hold({ jumpHeld: true }, chargeSeconds), IDLE]).state;
      return airborne.verticalSpeed;
    };
    expect(peak(0.4)).toBeGreaterThan(peak(0.05));
  });
});

describe("tricks", () => {
  const popThen = (trick: TrickName, delaySeconds: number) => [
    ...hold({ jumpHeld: true }, 0.5),
    ...hold({}, delaySeconds),
    { ...IDLE, trick },
    ...hold({}, 0.9),
  ];

  it.each<TrickName>(["kickflip", "heelflip", "treFlip"])("lands a %s started right after the pop", (trick) => {
    const { events, state } = run(skater(), popThen(trick, 0.03));
    expect(events).toContainEqual({ type: "landed", tricks: [trick] });
    expect(state.mode).toBe("rolling");
  });

  it("bails when the board is still flipping at touchdown", () => {
    const { events } = run(skater(), popThen("treFlip", 0.6));
    expect(events).toContainEqual({ type: "bailed", reason: "unfinishedTrick" });
    expect(eventTypes(events)).not.toContain("landed");
  });

  it("ignores trick keys on the ground", () => {
    expect(run(skater(), hold({ trick: "kickflip" }, 0.2)).events).toEqual([]);
  });

  it("recovers in place after a bail", () => {
    const { events, state } = run(skater(), [...popThen("treFlip", 0.6), ...hold({}, 2)]);
    expect(eventTypes(events)).toContain("recovered");
    expect(state.mode).toBe("rolling");
  });
});

describe("water", () => {
  const river: Terrain = {
    surfaceAt: (_x, z) => (z < -5 ? { kind: "water" } : { kind: "ground", height: 0 }),
  };

  it("falls in, then respawns stationary on the last dry spot", () => {
    const { events, state } = run({ ...skater(), speed: 8 }, hold({}, 4), river);
    expect(events).toContainEqual({ type: "bailed", reason: "water" });
    expect(eventTypes(events)).toContain("recovered");
    expect(state.position.z).toBeGreaterThanOrEqual(-5);
    expect(state.speed).toBe(0);
  });
});

describe("invariants", () => {
  const anyInput = fc.record<SkaterInput>({
    push: fc.boolean(),
    brake: fc.boolean(),
    steer: fc.constantFrom(-1, 0, 1),
    jumpHeld: fc.boolean(),
    trick: fc.constantFrom<TrickName | null>(null, "kickflip", "heelflip", "treFlip"),
  });

  it("keeps speed in range and never sinks below flat ground", async () => {
    await fc.assert(
      fc.property(fc.array(anyInput, { maxLength: 300 }), (inputs) => {
        const { state } = run(skater(), inputs);
        expect(state.speed).toBeGreaterThanOrEqual(0);
        expect(state.speed).toBeLessThanOrEqual(SKATE_TUNING.maxPushSpeed);
        expect(state.position.y).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it("does not mutate the previous state", () => {
    const before = Object.freeze(skater());
    stepSkater({ state: before, input: { ...IDLE, push: true }, dtSeconds: FRAME_SECONDS, terrain: FLAT });
    expect(before).toEqual(skater());
  });
});
