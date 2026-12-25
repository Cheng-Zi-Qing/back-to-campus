import { describe, expect, it } from "vitest";
import { reachBothBanks, withSunkenLips } from "./bridgeBanks";

const DECK = [{ x: 0, y: 5, z: 0 }, { x: 20, y: 5, z: 0 }];

describe("bridge banks", () => {
  it("leaves a deck alone when the ground already meets it", () => {
    expect(reachBothBanks(DECK, { width: 8, heightAt: () => 4.9 })).toEqual(DECK);
  });

  it("carries the deck on until the bank is as high as the road", () => {
    const heightAt = (x: number): number => (x < 0 || x > 23 ? 4.9 : -3);
    const reached = reachBothBanks(DECK, { width: 8, heightAt });
    expect([reached[0]?.x, reached.at(-1)?.x]).toEqual([-1, 24]);
    expect(reached.at(-1)?.y).toBeCloseTo(4.92);
  });

  it("goes on until both edges stand on the bank, not only the middle", () => {
    const heightAt = (x: number, z: number): number => (x < 20 || x > 20 + Math.abs(z) ? 4.9 : -3);
    expect(reachBothBanks(DECK, { width: 8, heightAt }).at(-1)?.x).toBe(25);
  });

  it("follows a road that slopes away behind the bank", () => {
    const heightAt = (x: number): number => (x < 0 ? 4.9 : x < 22 ? -3 : 4.7 - (x - 22) * 0.06);
    const reached = reachBothBanks(DECK, { width: 8, heightAt });
    expect(reached.at(-1)?.x).toBe(22);
    expect(reached.at(-1)?.y).toBeCloseTo(4.72);
  });

  it("climbs to the top of the bank when the map ends the bridge on its slope", () => {
    const heightAt = (x: number): number => (x < 0 ? 4.9 : x < 18 ? -3 : Math.min(6, 5 + (x - 20) * 0.4));
    const reached = reachBothBanks(DECK, { width: 2, heightAt });
    expect(reached.at(-1)?.y).toBeCloseTo(6.02);
    expect(reached.at(-1)?.x).toBeGreaterThan(22);
    expect(reached.filter(({ x }) => x > 20).every(({ x, y }) => y > heightAt(x))).toBe(true);
  });

  it("does not climb a hillside that goes on rising", () => {
    const heightAt = (x: number): number => (x < 0 ? 4.9 : x < 18 ? -3 : 5 + (x - 20) * 0.4);
    expect(reachBothBanks(DECK, { width: 2, heightAt }).at(-1)?.x).toBe(20);
  });

  it("does not run out over a valley that never comes up", () => {
    expect(reachBothBanks(DECK, { width: 8, heightAt: () => -3 })).toEqual(DECK);
  });

  it("never lets the ground stand above the added part", () => {
    const heightAt = (x: number): number => (x < 20 ? 4.9 : x < 22 ? 5.2 : x < 24 ? 2 : 4.9);
    const reached = reachBothBanks([{ x: 0, y: 5, z: 0 }, { x: 23, y: 5, z: 0 }], { width: 2, heightAt });
    expect(reached.filter(({ x }) => x > 23).every(({ x, y }) => y > heightAt(x))).toBe(true);
  });

  it("sinks the drawn edge into the road, so that no step shows", () => {
    const drawn = withSunkenLips(DECK, { width: 8, heightAt: () => 4.8 });
    expect([drawn[0], drawn.at(-1)]).toEqual([{ x: -1.2, y: 4.74, z: 0 }, { x: 21.2, y: 4.74, z: 0 }]);
  });

  it("draws no edge down from a deck that ends in the air", () => {
    expect(withSunkenLips(DECK, { width: 8, heightAt: () => -3 })).toEqual(DECK);
  });
});
