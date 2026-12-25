import { BufferGeometry, Float32BufferAttribute, Group, Mesh } from "three";
import type { Material } from "three";
import type { HeightGrid } from "./heightGrid";
import { drapedHeight } from "./streets/drape";

type Corner = readonly [x: number, z: number];
export type PavedQuad = readonly [northWest: Corner, northEast: Corner, southEast: Corner, southWest: Corner];
export const PAVING_LIFT = 0.025;
const STEP = 0.5;

export function createBrickPaving(quads: readonly PavedQuad[], terrain: HeightGrid, material: Material): Group {
  const heightAt = drapedHeight(terrain);
  return new Group().add(...quads.map((quad) => {
    const mesh = new Mesh(drapeQuad(quad, (x, z) => heightAt(x, z) + PAVING_LIFT), material);
    mesh.receiveShadow = true;
    return mesh;
  }));
}

function drapeQuad([northWest, northEast, southEast, southWest]: PavedQuad, heightAt: (x: number, z: number) => number): BufferGeometry {
  const lengthOf = (from: Corner, to: Corner): number => Math.hypot(to[0] - from[0], to[1] - from[1]);
  const columns = Math.ceil(Math.max(lengthOf(northWest, northEast), lengthOf(southWest, southEast)) / STEP);
  const rows = Math.ceil(Math.max(lengthOf(northWest, southWest), lengthOf(northEast, southEast)) / STEP);
  const spots = Array.from({ length: (rows + 1) * (columns + 1) }, (_, index): Corner => {
    const [right, down] = [(index % (columns + 1)) / columns, Math.floor(index / (columns + 1)) / rows];
    const mix = (axis: 0 | 1): number => (northWest[axis] * (1 - right) + northEast[axis] * right) * (1 - down) + (southWest[axis] * (1 - right) + southEast[axis] * right) * down;
    return [mix(0), mix(1)];
  });
  const cells = Array.from({ length: rows * columns }, (_, cell) => Math.floor(cell / columns) * (columns + 1) + (cell % columns));
  const geometry = new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(spots.flatMap(([x, z]) => [x, heightAt(x, z), z]), 3))
    .setAttribute("uv", new Float32BufferAttribute(spots.flat(), 2))
    .setIndex(cells.flatMap((corner) => [corner, corner + columns + 1, corner + 1, corner + 1, corner + columns + 1, corner + columns + 2]));
  geometry.computeVertexNormals();
  return geometry;
}
