import { describe, expect, it } from "vitest";
import { poseBefore } from "./faultShots.mjs";

const wall = [[-10, -10], [10, -10], [10, 0], [-10, 0]];
const isInside = (ring, x, z) => x > ring[0][0] && x < ring[1][0] && z > ring[0][1] && z < ring[2][1];

describe("where the camera stands to see a fault", () => {
  it("stands on the open side of the wall and looks back at it", () => {
    const [x, z, heading] = poseBefore({ x: 0, z: 0.3 }, [wall], isInside).split(",").map(Number);
    expect(z).toBeGreaterThan(3);
    const ahead = { x: x - Math.sin(heading) * Math.hypot(x, z - 0.3), z: z - Math.cos(heading) * Math.hypot(x, z - 0.3) };
    expect(Math.hypot(ahead.x, ahead.z - 0.3)).toBeLessThan(0.3);
  });

  it("steps no farther than the open ground reaches", () => {
    const across = [[-10, 4], [10, 4], [10, 14], [-10, 14]];
    const [x, z] = poseBefore({ x: 0, z: 0.3 }, [wall, across], isInside).split(",").map(Number);
    expect(isInside(across, x, z)).toBe(false);
  });
});
