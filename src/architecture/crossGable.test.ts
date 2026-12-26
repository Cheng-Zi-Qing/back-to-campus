import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { crossGableGeometry } from "./crossGable";

const roof = new Mesh(crossGableGeometry({ half: 5, foot: 0, corner: 1, top: 6 }), new MeshBasicMaterial());
const seenFrom = (from: Vector3, toward: Vector3) => new Raycaster(from, toward).intersectObject(roof)[0]?.point;
const heightAt = (x: number, z: number) => seenFrom(new Vector3(x, 20, z), new Vector3(0, -1, 0))?.y;

describe("a roof of two crossing gables", () => {
  it("keeps its height along both ridges and falls to the four corners", () => {
    for (const [x, z] of [[0.01, 0.02], [4.9, 0.01], [-4.9, 0.01], [0.01, 4.9], [0.01, -4.9]] as const) expect(heightAt(x, z)).toBeCloseTo(6, 1);
    for (const [x, z] of [[4.9, 4.89], [-4.9, 4.89], [4.9, -4.89], [-4.9, -4.89]] as const) expect(heightAt(x, z)).toBeCloseTo(1.1, 1);
  });

  it("closes all four sides, seen from outside", () => {
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      for (const height of [0.5, 5.5]) expect(seenFrom(new Vector3(x * 20 + z * 0.1, height, z * 20 + x * 0.1), new Vector3(-x, 0, -z))?.length()).toBeLessThan(9);
    }
  });
});
