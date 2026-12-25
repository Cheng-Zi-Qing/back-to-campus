import { describe, expect, it } from "vitest";
import { crownSpots, leafFaults } from "./leafFaults.mjs";

const GREEN = "#5a7034";
const RUST = "#9c5a2c";
const inSeason = { season: "spring", hues: [115, 138] };
const crowns = (color, count) => Array.from({ length: count }, (_, index) => ({ x: index, z: 0, color }));

describe("leaves in the season the school is drawn in", () => {
  it("passes green crowns", () => {
    expect(leafFaults(crowns(GREEN, 40), inSeason)).toEqual([]);
  });

  it("reports autumn crowns among green ones, with an example", () => {
    const [fault, ...others] = leafFaults([...crowns(GREEN, 30), ...crowns(RUST, 10)], inSeason);
    expect(others).toEqual([]);
    expect(fault).toMatch(/10 of 40 broadleaf crowns.*spring.*#9c5a2c/);
  });

  it("lets a few odd crowns pass, such as one with a roof or a lamp in the picture", () => {
    expect(leafFaults([...crowns(GREEN, 99), ...crowns(RUST, 1)], inSeason)).toEqual([]);
  });

  it("fails when no crown was seen", () => {
    expect(leafFaults([], inSeason)).toHaveLength(1);
  });

  it("looks only at broadleaf trees with a wide crown, spread over the whole map", () => {
    const tree = (x, species, crownRadius) => ({ x, z: 0, species, crownRadius });
    const trees = Array.from({ length: 1000 }, (_, x) => tree(x, "broadleaf", 5));
    const spots = crownSpots([...trees, tree(1, "pine", 6), tree(2, "evergreen", 6), tree(3, "broadleaf", 1)], 50);
    expect(spots.length).toBeLessThanOrEqual(50);
    expect(Math.max(...spots.map(({ x }) => x))).toBeGreaterThan(900);
    expect(crownSpots([tree(1, "evergreen", 6), tree(3, "broadleaf", 1)], 50)).toEqual([]);
  });
});
