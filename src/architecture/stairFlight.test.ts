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

  it("takes the number of risers counted in a photo", () => {
    const countOf = (risers?: number): number => {
      const kit = createMeshKit<FacadeMaterial>(new Set());
      addStairFlight(kit, { ...flightTo("south"), from: 3.5, ...(risers === undefined ? {} : { risers }) }, LOOK);
      const position = kit.build().get("steel")?.getAttribute("position");
      return new Set(Array.from({ length: position?.count ?? 0 }, (_, index) => position?.getY(index).toFixed(3))).size / 2;
    };
    expect(countOf()).toBe(2);
    expect(countOf(4)).toBe(3);
  });

  it("sets every riser back under its tread and marks its foot with a dark joint", () => {
    const kit = createMeshKit<FacadeMaterial>(new Set());
    addStairFlight(kit, flightTo("south"), LOOK);
    const parts = kit.build();
    const boxOf = (material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(parts.get(material)?.getAttribute("position") as never);
    expect(boxOf("concrete").max.z).toBeLessThan(boxOf("steel").max.z - 0.02);
    expect(boxOf("darkRoof").max.z).toBeLessThan(boxOf("steel").max.z);
    expect(boxOf("darkRoof").max.z).toBeGreaterThan(boxOf("concrete").max.z);
    expect(boxOf("darkRoof").min.y).toBeCloseTo(3, 1);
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
