import { InstancedMesh, Matrix4, ShaderLib, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../random";
import { createShoreRocks } from "./shoreRocks";
import { shadeAsStone } from "./stoneShading";
import type { ShoreRock } from "./shoreRocks";

const slope = (x: number): number => x * 0.1;
const shore = { groundAt: slope, waterLevel: 2 };

describe("rocks along the shore", () => {
  const rocks: ShoreRock[] = Array.from({ length: 200 }, (_, index) => [index * 3, index % 7, 1]);
  const meshes = createShoreRocks(rocks, shore, createSeededRandom(3)).children.filter((child) => child instanceof InstancedMesh);

  it("draws every rock once", () => {
    expect(meshes.reduce((sum, mesh) => sum + mesh.count, 0)).toBe(rocks.length);
  });

  it("lays them on the ground and lets them cast shadows", () => {
    for (const mesh of meshes) {
      expect(mesh.castShadow).toBe(true);
      const matrix = new Matrix4();
      mesh.getMatrixAt(0, matrix);
      const at = new Vector3().setFromMatrixPosition(matrix);
      expect(Math.abs(at.y - slope(at.x))).toBeLessThan(0.3);
    }
  });

  it("adds nothing where a school has no rocky shore", () => {
    expect(createShoreRocks([], shore, createSeededRandom(3)).children).toEqual([]);
  });

  it("gives stone a grain and wets it at the water level", () => {
    const { vertexShader, fragmentShader } = ShaderLib.standard;
    const shaded = shadeAsStone({ vertexShader, fragmentShader, uniforms: {} }, 2);
    expect(shaded.uniforms.uWaterLevel?.value).toBe(2);
    for (const part of ["vStone =", "vAbove ="]) expect(shaded.vertexShader).toContain(part);
    for (const part of ["stoneRelief(", "soaked"]) expect(shaded.fragmentShader).toContain(part);
  });

  it("refuses a shader it no longer fits", () => {
    expect(() => shadeAsStone({ vertexShader: "", fragmentShader: "", uniforms: {} }, 2)).toThrow();
  });
});
