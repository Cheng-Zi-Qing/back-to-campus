import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, ShapeUtils, Vector2, DoubleSide } from "three";
import type { Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { requirePresent } from "../../invariant";
import { groupIntoChunks, reachOfChunk } from "../chunks";
import type { Piece } from "../growth";
import type { HeightGrid } from "../heightGrid";
import type { Area, Building } from "../mapPackage";
import { insideAlong, longEdges } from "../rings";

const ROOF_STEP = 1;
const CHUNK_METERS = 320;
const KEY_STRIDE = 1 << 16;

export type RoofSource = Readonly<{ roofs: HeightGrid; aerial: Texture; aerialMeters: Area }>;

export function createRoofs(buildings: readonly Building[], source: RoofSource): Group {
  const group = new Group();
  for (const roofs of planRoofs(buildings, source).flatMap(({ build }) => build())) group.add(roofs);
  return group;
}

export function planRoofs(buildings: readonly Building[], source: RoofSource): Piece[] {
  const material = new MeshStandardMaterial({ map: source.aerial, roughness: 0.95, shadowSide: DoubleSide });
  return groupIntoChunks(buildings, CHUNK_METERS, cornerOf).map(({ x, z, items }) => ({ x, z, reach: reachOfChunk(CHUNK_METERS), build: () => {
    const roofs = new Mesh(merged(items.map((building) => roofOf(building, source))), material);
    roofs.castShadow = true;
    roofs.receiveShadow = true;
    return [roofs];
  } }));
}

const merged = (parts: BufferGeometry[]): BufferGeometry => requirePresent(mergeGeometries(parts), "merged roof geometry");

export function cornerOf({ ring }: Building): Readonly<{ x: number; z: number }> {
  const [x, z] = requirePresent(ring[0], "building corner");
  return { x, z };
}

function roofOf(building: Building, { roofs, aerialMeters }: RoofSource): BufferGeometry {
  const contour = longEdges(building.ring).map(({ x, z }) => new Vector2(x, z));
  const flat = building.isOpenRoof ? [] : ShapeUtils.triangulateShape(contour, []).flatMap((triangle) =>
    [...triangle].reverse().flatMap((corner) => {
      const { x, y } = requirePresent(contour[corner], "roof corner");
      return [x, building.eaves, y];
    }),
  );
  const positions = facingUp([...flat, ...(building.isRoofMeasured ? raisedRoof(building, roofs) : [])]);
  const uvs = positions.flatMap((_, index) =>
    index % 3 === 0
      ? [
          ((positions[index] ?? 0) - aerialMeters.west) / (aerialMeters.east - aerialMeters.west),
          1 - ((positions[index + 2] ?? 0) - aerialMeters.north) / (aerialMeters.south - aerialMeters.north),
        ]
      : [],
  );
  return shaped(positions, uvs);
}

function raisedRoof({ ring, eaves, isOpenRoof }: Building, roofs: HeightGrid): number[] {
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)];
  const [west, north] = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...zs))];
  const [columns, rows] = [Math.ceil(Math.max(...xs)) - west, Math.ceil(Math.max(...zs)) - north];
  const insideRow = Array.from({ length: rows + 3 }, (_, index) => insideAlong(ring, north + (index - 1) * ROOF_STEP));
  const isInside = remembered((column, row) => requirePresent(insideRow[row + 1], "roof row")(west + column * ROOF_STEP));
  const middleRow = Array.from({ length: rows }, (_, row) => insideAlong(ring, north + row * ROOF_STEP + 0.5));
  const isDeep = (column: number, row: number): boolean => isInside(column + 1, row + 1) && isInside(column - 1, row + 1) && isInside(column + 1, row - 1) && isInside(column - 1, row - 1);
  const vertex = remembered((column, row): readonly [number, number, number] => {
    const [x, z] = [west + column * ROOF_STEP, north + row * ROOF_STEP];
    if (isOpenRoof) return [x, roofs.heightAt(x, z), z];
    return [x, isDeep(column, row) ? Math.max(eaves - 0.1, roofs.heightAt(x, z)) : eaves - 0.1, z];
  });
  return Array.from({ length: columns * rows }, (_, index) => [index % columns, Math.floor(index / columns)] as const).flatMap(([column, row]) => {
    const [a, b, c, d] = [vertex(column, row), vertex(column, row + 1), vertex(column + 1, row + 1), vertex(column + 1, row)];
    if (isOpenRoof ? !requirePresent(middleRow[row], "roof row")(a[0] + 0.5) : Math.max(a[1], b[1], c[1], d[1]) < eaves) return [];
    return [...a, ...b, ...c, ...a, ...c, ...d];
  });
}

function remembered<Value>(compute: (column: number, row: number) => Value): (column: number, row: number) => Value {
  const known = new Map<number, Value>();
  return (column, row) => {
    const key = (row + 1) * KEY_STRIDE + column + 1;
    const found = known.get(key);
    if (found !== undefined) return found;
    const value = compute(column, row);
    known.set(key, value);
    return value;
  };
}

function facingUp(positions: number[]): number[] {
  return Array.from({ length: positions.length / 9 }, (_, triangle) => positions.slice(triangle * 9, triangle * 9 + 9)).flatMap((corners) => {
    const [ax = 0, , az = 0, bx = 0, , bz = 0, cx = 0, , cz = 0] = corners;
    const turnsUp = (bz - az) * (cx - ax) - (bx - ax) * (cz - az) >= 0;
    return turnsUp ? corners : [...corners.slice(0, 3), ...corners.slice(6, 9), ...corners.slice(3, 6)];
  });
}

function shaped(positions: number[], uvs: number[]): BufferGeometry {
  const geometry = new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(positions, 3))
    .setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}
