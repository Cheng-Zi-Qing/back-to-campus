import { Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { createBrickPaving, PAVING_LIFT } from "./brickPaving";

const terrain = { area: { west: -20, east: 20, north: -20, south: 20 }, heightAt: (x: number) => x * 0.1 };

describe("brick paving", () => {
  it("follows the slope of the ground and stays just above it", () => {
    const paving = createBrickPaving([[[0, 0], [6, 0], [6, 4], [0, 4]]], terrain, new MeshStandardMaterial());
    const mesh = paving.children[0];
    if (!(mesh instanceof Mesh)) throw new Error("no paving mesh");
    const position = mesh.geometry.getAttribute("position");
    for (let index = 0; index < position.count; index++) expect(position.getY(index) - position.getX(index) * 0.1).toBeCloseTo(PAVING_LIFT);
    const normal = mesh.geometry.getAttribute("normal");
    expect(normal.getY(0)).toBeGreaterThan(0.9);
  });
});
