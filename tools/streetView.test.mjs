import { describe, expect, it } from "vitest";
import { fourSides, streetViewLink } from "./streetView.mjs";

const center = { latitude: 41.66, longitude: -91.53 };
const partOf = (link, name) => new URL(link).searchParams.get(name);

describe("street view links", () => {
  it("turns our heading into a compass bearing", () => {
    const bearing = (heading) => partOf(streetViewLink({ x: 0, z: 0, heading, pitch: 0 }, center), "heading");
    expect([0, -Math.PI / 2, Math.PI, Math.PI / 2].map(bearing)).toEqual(["0", "90", "180", "270"]);
  });

  it("stands at the center of the campus for 0,0 and moves north for a negative z", () => {
    const latitude = (z) => Number(partOf(streetViewLink({ x: 0, z, heading: 0, pitch: 0 }, center), "viewpoint").split(",")[0]);
    expect(latitude(0)).toBeCloseTo(41.66, 5);
    expect(latitude(-111.3)).toBeCloseTo(41.661, 4);
  });

  it("looks at a building from outside on each of its four sides", () => {
    const views = Object.fromEntries(fourSides({ west: 0, east: 20, north: 0, south: 10 }).map((view) => [view.name, view]));
    expect(views.east.x).toBeGreaterThan(20);
    expect(views.west.x).toBeLessThan(0);
    expect(views.south.z).toBeGreaterThan(10);
    expect(views.north.z).toBeLessThan(0);
  });
});
