import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { createWindowLights, ROOM_SURFACE } from "./windowLights";

describe("rooms behind clear glass", () => {
  it("light up at dusk and fade by day, however often the hour changes", () => {
    const wall = new MeshStandardMaterial({ name: ROOM_SURFACE, emissiveIntensity: 0.7 });
    const lights = createWindowLights();
    lights.addToBuildings(new Group().add(new Mesh(new BoxGeometry(), wall), new Mesh(new BoxGeometry(), wall)));
    lights.setGlow(1);
    expect(wall.emissiveIntensity).toBeCloseTo(0.7);
    for (const _ of [1, 2]) lights.setGlow(0);
    expect(wall.emissiveIntensity).toBeCloseTo(0.14);
    lights.setGlow(1);
    expect(wall.emissiveIntensity).toBeCloseTo(0.7);
  });
});
