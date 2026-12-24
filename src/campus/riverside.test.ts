import { describe, expect, it } from "vitest";
import { BRIDGES, BUILDINGS, RIVER, riversideTerrain, SPAWN } from "./riverside";

describe("riversideTerrain", () => {
  it("is water in the middle of the river away from bridges", () => {
    expect(riversideTerrain.surfaceAt(0, 100).kind).toBe("water");
  });

  it("is rideable on every bridge deck", () => {
    for (const bridge of BRIDGES) {
      expect(riversideTerrain.surfaceAt(0, bridge.centerZ).kind).toBe("ground");
    }
  });

  it("is rideable on both banks", () => {
    expect(riversideTerrain.surfaceAt(RIVER.maxX + 3, 60).kind).toBe("ground");
    expect(riversideTerrain.surfaceAt(RIVER.minX - 3, 60).kind).toBe("ground");
  });

  it("is solid inside every building", () => {
    for (const building of BUILDINGS) {
      expect(riversideTerrain.surfaceAt(building.centerX, building.centerZ).kind).toBe("solid");
    }
  });

  it("is solid beyond the edge of the world", () => {
    expect(riversideTerrain.surfaceAt(5000, 0).kind).toBe("solid");
  });

  it("spawns the skater on dry open ground on the east bank", () => {
    expect(riversideTerrain.surfaceAt(SPAWN.position.x, SPAWN.position.z)).toEqual({ kind: "ground", height: 0 });
    expect(SPAWN.position.x).toBeGreaterThan(RIVER.maxX);
  });
});
