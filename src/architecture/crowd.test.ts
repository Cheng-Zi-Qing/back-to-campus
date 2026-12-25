import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../random";
import { createCrowd } from "./crowd";

const fans = Array.from({ length: 1000 }, (_, index) => ({ seat: { x: index, y: 5, z: 0, heading: 0, section: 0 }, color: 0xf2b41c }));

describe("a crowd in the stands", () => {
  const crowd = createCrowd(fans, createSeededRandom(3));

  it("fills most of the seats, not every one", () => {
    expect(crowd.mesh.count).toBeGreaterThan(850);
    expect(crowd.mesh.count).toBeLessThan(1000);
  });

  it("stays light enough to draw for a whole stadium", () => {
    expect(crowd.mesh.geometry.getAttribute("position").count / 3).toBeLessThanOrEqual(40);
  });

  it("is not drawn once nobody is left", () => {
    crowd.show({ seconds: 1, presence: 0.4 });
    expect(crowd.mesh.visible).toBe(true);
    crowd.show({ seconds: 2, presence: 0 });
    expect(crowd.mesh.visible).toBe(false);
  });
});
