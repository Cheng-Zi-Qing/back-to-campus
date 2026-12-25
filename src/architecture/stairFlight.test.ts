import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { heightOnDeck } from "../world/bridges";
import type { FacadeMaterial, Side } from "./facade";
import { createMeshKit } from "./meshKit";
import { addStairFlight, flightDeck } from "./stairFlight";

const LOOK = { wall: "concrete", tread: "steel", rail: "lightMetal" } as const;
const flightTo = (down: Side) => ({ plot: { x: [0, down === "east" || down === "west" ? 4 : 1.6], z: [0, down === "east" || down === "west" ? 1.6 : 4] }, down, from: 5, to: 3, foot: 0 } as const);

describe("a flight of stairs", () => {
  it("fills its plot from the foot to one riser below the upper floor", () => {
    const kit = createMeshKit<FacadeMaterial>(new Set());
    addStairFlight(kit, flightTo("south"), LOOK);
    const bounds = new Box3().setFromBufferAttribute(kit.build().get("steel")?.getAttribute("position") as never);
    expect([bounds.min.x, bounds.max.x, bounds.min.z, bounds.max.z].map((value) => Number(value.toFixed(2)) + 0)).toEqual([0, 1.6, 0, 4]);
    expect(bounds.max.y).toBeGreaterThan(4.8);
    expect(bounds.max.y).toBeLessThan(5);
  });

  it("leaves the rails out where a wide flight has its own", () => {
    const kit = createMeshKit<FacadeMaterial>(new Set());
    addStairFlight(kit, flightTo("south"), { ...LOOK, railAt: "none" });
    expect(kit.build().has("lightMetal")).toBe(false);
  });

  it.each([["south", [0.8, 0.1], [0.8, 3.9]], ["north", [0.8, 3.9], [0.8, 0.1]], ["east", [0.1, 0.8], [3.9, 0.8]], ["west", [3.9, 0.8], [0.1, 0.8]]] as const)("can be walked down towards the %s", (down, [highX, highZ], [lowX, lowZ]) => {
    const deck = flightDeck(flightTo(down));
    expect(heightOnDeck(deck, highX, highZ)).toBeCloseTo(4.95, 1);
    expect(heightOnDeck(deck, lowX, lowZ)).toBeCloseTo(3.05, 1);
  });
});
