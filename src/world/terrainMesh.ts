import { BufferAttribute, BufferGeometry, Group, LOD, Mesh } from "three";
import type { MeshStandardMaterial } from "three";
import { breathe } from "../app/breathe";
import { splitArea } from "./chunks";
import { DRAWN_CELL_METERS } from "./drawnGround";
import type { HeightGrid } from "./heightGrid";
import type { Area } from "./mapPackage";

const CHUNK_METERS = 220;
const CHUNKS_PER_BREATH = 12;
const SKIRT_METERS = 2;
const DETAIL_LEVELS = [{ cell: DRAWN_CELL_METERS, from: 0 }, { cell: 5, from: 380 }, { cell: 10, from: 900 }] as const;

export async function createTerrain(terrain: HeightGrid, material: MeshStandardMaterial): Promise<Group> {
  const group = new Group();
  for (const [index, piece] of splitArea(terrain.area, CHUNK_METERS).entries()) {
    if (index % CHUNKS_PER_BREATH === 0) await breathe();
    const [x, z] = [(piece.west + piece.east) / 2, (piece.north + piece.south) / 2];
    const levels = new LOD();
    levels.position.set(x, 0, z);
    for (const { cell, from } of DETAIL_LEVELS) {
      const mesh = new Mesh(createPatch(piece, terrain, cell).translate(-x, 0, -z), material);
      mesh.receiveShadow = true;
      levels.addLevel(mesh, from);
    }
    group.add(levels);
  }
  return group;
}

function createPatch(piece: Area, { heightAt }: HeightGrid, cell: number): BufferGeometry {
  const xs = withSkirt(piece.west, piece.east, cell);
  const zs = withSkirt(piece.north, piece.south, cell);
  const positions = new Float32Array(xs.length * zs.length * 3);
  const normals = new Float32Array(positions.length);
  zs.forEach(({ at: z, drop: dropZ }, row) =>
    xs.forEach(({ at: x, drop: dropX }, column) => {
      const slopeX = (heightAt(x + cell / 2, z) - heightAt(x - cell / 2, z)) / cell;
      const slopeZ = (heightAt(x, z + cell / 2) - heightAt(x, z - cell / 2)) / cell;
      const length = Math.hypot(slopeX, 1, slopeZ);
      const offset = (row * xs.length + column) * 3;
      positions[offset] = x;
      positions[offset + 1] = heightAt(x, z) - Math.max(dropX, dropZ);
      positions[offset + 2] = z;
      normals[offset] = -slopeX / length;
      normals[offset + 1] = 1 / length;
      normals[offset + 2] = -slopeZ / length;
    }),
  );
  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(positions, 3))
    .setAttribute("normal", new BufferAttribute(normals, 3))
    .setIndex(new BufferAttribute(trianglesOf(xs.length, zs.length), 1));
}

function trianglesOf(across: number, along: number): Uint32Array {
  const indices = new Uint32Array((across - 1) * (along - 1) * 6);
  let next = 0;
  for (let row = 0; row < along - 1; row++) {
    for (let column = 0; column < across - 1; column++) {
      const corner = row * across + column;
      const below = corner + across;
      for (const vertex of [corner, below, corner + 1, corner + 1, below, below + 1]) indices[next++] = vertex;
    }
  }
  return indices;
}

function withSkirt(start: number, end: number, cell: number): { at: number; drop: number }[] {
  const inner = Array.from({ length: Math.round((end - start) / cell) + 1 }, (_, index) => ({ at: Math.min(end, start + index * cell), drop: 0 }));
  return [{ at: start, drop: SKIRT_METERS }, ...inner, { at: end, drop: SKIRT_METERS }];
}
