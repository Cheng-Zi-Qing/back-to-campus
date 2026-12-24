import { DoubleSide, FrontSide, Mesh, MeshStandardMaterial, Texture } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../mapPackage";
import { createRoofs } from "./flatRoofs";

const map = JSON.parse(rawMap) as MapSummary;
const roofs = createRoofs(map.buildings.slice(0, 40), { roofs: { area: map.areaMeters, heightAt: () => 0 }, aerial: new Texture(), aerialMeters: map.aerialMeters });

describe("shade under flat roofs", () => {
  it("keeps the sun out, although each roof is one sheet facing the sky", () => {
    const meshes = roofs.children.filter((child): child is Mesh => child instanceof Mesh);
    expect(meshes.length).toBeGreaterThan(0);
    for (const { material, castShadow } of meshes) {
      expect(castShadow).toBe(true);
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      if (material instanceof MeshStandardMaterial) expect([DoubleSide, FrontSide]).toContain(material.shadowSide);
    }
  });
});
