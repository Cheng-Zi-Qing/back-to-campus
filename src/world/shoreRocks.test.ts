import { Box3, InstancedMesh, Matrix4, ShaderLib, Vector3 } from "three";
import type { BufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../random";
import { createShoreRocks } from "./shoreRocks";
import { shadeAsStone } from "./stoneShading";
import type { ShoreRock } from "./shoreRocks";
import type { Planned } from "./planner";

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

  it("draws rocks with fewer faces from far away, as large as before", () => {
    const things: Planned[] = [];
    const planned = createShoreRocks(rocks, { ...shore, planner: { plan: (thing) => things.push(thing) } }, createSeededRandom(3)).children.filter((child) => child instanceof InstancedMesh);
    const facesFrom = (meters: number): number => {
      for (const { show } of things) show(meters);
      return planned.reduce((sum, { geometry }) => sum + (geometry.index?.count ?? 0) / 3, 0) / planned.length;
    };
    const widthOf = (): number => Math.max(...planned.map(({ geometry }) => new Box3().setFromBufferAttribute(geometry.getAttribute("position") as BufferAttribute).getSize(new Vector3()).length()));
    expect(facesFrom(0)).toBe(80);
    const near = widthOf();
    expect(facesFrom(400)).toBe(20);
    expect(widthOf() / near).toBeCloseTo(1, 0);
    expect(facesFrom(1500)).toBe(8);
    expect(widthOf() / near).toBeCloseTo(1, 0);
    expect(facesFrom(0)).toBe(80);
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
