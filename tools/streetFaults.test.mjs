import { describe, expect, it } from "vitest";
import { roadLook, roadSpots, streetFaults } from "./streetFaults.mjs";

const CONCRETE = { color: "#b9b4a6", lightness: 73, isSunlit: true };
const ASPHALT = { color: "#6f6d66", lightness: 46, isSunlit: true };
const SHADED_CONCRETE = { color: "#4a525d", lightness: 34, isSunlit: false };
const seen = (name, aerial, ours, surface = "asphalt") => ({ name, surface, spot: { x: 0, z: 0 }, aerial, ours });

describe("faults of the street surfaces", () => {
  it("reports a street drawn as dark asphalt where the aerial shows pale concrete", () => {
    const faults = streetFaults([seen("Market Street", CONCRETE, ASPHALT), seen("Market Street", CONCRETE, ASPHALT), seen("Market Street", CONCRETE, ASPHALT)]);
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(/Market Street .*darker than the aerial.*drawn as asphalt/);
  });

  it("passes a street that matches the aerial", () => {
    expect(streetFaults(Array.from({ length: 3 }, () => seen("Long Street", CONCRETE, CONCRETE, "concrete")))).toEqual([]);
  });

  it("does not judge a street by spots that lie in a shadow in the aerial", () => {
    expect(streetFaults(Array.from({ length: 5 }, () => seen("Long Street", SHADED_CONCRETE, CONCRETE, "concrete")))).toEqual([]);
  });

  it("does not judge a street by spots that lie in the shadow of a building of ours", () => {
    const inOurShadow = roadLook([[89, 111, 128]]);
    expect(streetFaults(Array.from({ length: 3 }, () => seen("Market Street", CONCRETE, inOurShadow, "concrete")))).toEqual([]);
    expect(streetFaults(Array.from({ length: 3 }, () => seen("Market Street", CONCRETE, roadLook([[84, 86, 90]]))))).toHaveLength(1);
  });

  it("does not call pale concrete too light where trees shade most of the street in the aerial", () => {
    const dappled = Array.from({ length: 4 }, () => seen("Long Street", ASPHALT, CONCRETE, "concrete"));
    expect(streetFaults([...dappled, seen("Long Street", CONCRETE, CONCRETE, "concrete")])).toEqual([]);
    expect(streetFaults(dappled)).toHaveLength(1);
  });

  it("judges the parts of one street with different surfaces on their own", () => {
    const parts = [...Array.from({ length: 5 }, () => seen("Long Street", CONCRETE, CONCRETE, "concrete")), ...Array.from({ length: 3 }, () => seen("Long Street", CONCRETE, ASPHALT))];
    expect(streetFaults(parts)).toHaveLength(1);
  });

  it("tells sunlit paving from blue shadow and green crowns", () => {
    const isSunlit = (color) => roadLook([color]).isSunlit;
    expect([[187, 179, 163], [111, 109, 102], [74, 82, 93], [82, 93, 73]].map(isSunlit)).toEqual([true, true, false, false]);
  });

  it("does not judge a street seen at one spot only", () => {
    expect(streetFaults([seen("Short Street", CONCRETE, ASPHALT)])).toEqual([]);
  });
});

describe("road spots", () => {
  const street = { kind: "secondary", name: "Long Street", bridge: false, tunnel: false, width: 11, surface: "asphalt", points: [[0, 0], [0, 400]] };

  it("stands on the middle of the road every so often, a fixed number of times a street at most", () => {
    const spots = roadSpots({ lines: [street], trees: [] });
    expect(spots).toHaveLength(16);
    expect(spots.every(({ spot }) => spot.x === 0)).toBe(true);
    expect(new Set(spots.map(({ spot }) => spot.z)).size).toBe(16);
  });

  it("stays on the map and inside the aerial", () => {
    const within = [{ west: -50, east: 50, north: -50, south: 200 }, { west: -50, east: 50, north: 100, south: 500 }];
    const spots = roadSpots({ lines: [street], trees: [], within });
    expect(spots.length).toBeGreaterThan(0);
    expect(spots.every(({ spot }) => spot.z > 110 && spot.z < 190)).toBe(true);
  });

  it("leaves out bridges, narrow lanes, footways and spots under a tree crown", () => {
    const others = [{ ...street, name: "A Bridge", bridge: true }, { ...street, name: "A Lane", width: 4 }, { ...street, name: "A Path", kind: "footway" }];
    expect(roadSpots({ lines: others, trees: [] })).toEqual([]);
    const shaded = Array.from({ length: 41 }, (_, index) => ({ x: 0, z: index * 10, crownRadius: 6 }));
    expect(roadSpots({ lines: [street], trees: shaded })).toEqual([]);
  });
});
