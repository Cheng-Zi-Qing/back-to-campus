import { Float32BufferAttribute } from "three";
import type { BufferGeometry } from "three";
import { requirePresent } from "../invariant";

type Spot = readonly [x: number, y: number, z: number];
type Room = readonly [column: number, row: number];
export type RoomUv = readonly [left: number, low: number, right: number, high: number];

export const ROOM_METERS = 3.6;
const WIDEST_WINDOW = 4.6;
const ROOM_COUNT = 512;
const SAME_SPOT = 0.4;
const INSIDE = 0.995;
export const ALWAYS_LIT: RoomUv = [-1, 0, -1 + INSIDE, INSIDE];
export const LAMP_UV: RoomUv = [-0.55, 0.9, -0.45, 0.95];

const wrapped = (value: number): number => ((Math.round(value) % ROOM_COUNT) + ROOM_COUNT) % ROOM_COUNT;

export function roomOf([x, y, z]: Spot): Room {
  const [column, row, depth] = [x, y, z].map((value) => Math.round(value / SAME_SPOT)) as [number, number, number];
  return [wrapped(column * 37 + depth * 101 + row * 5), wrapped(row * 53 + column * 3 + depth * 7)];
}

export function windowUv(spot: Spot, [low, high]: readonly [number, number] = [0, 1]): RoomUv {
  const [column, row] = roomOf(spot);
  return [column, row + low * INSIDE, column + INSIDE, row + high * INSIDE];
}

export function withRooms(geometry: BufferGeometry): BufferGeometry {
  const position = geometry.getAttribute("position");
  const uv = new Float32Array(position.count * 2);
  for (const face of facesOf(geometry)) {
    const spots = face.map((vertex): Spot => [position.getX(vertex), position.getY(vertex), position.getZ(vertex)]);
    const place = placeIn(spots);
    spots.forEach((spot, index) => uv.set(place(spot), 2 * requirePresent(face[index], "face vertex")));
  }
  return geometry.clone().setAttribute("uv", new Float32BufferAttribute(uv, 2));
}

function placeIn(spots: readonly Spot[]): (spot: Spot) => readonly [number, number] {
  const reachOf = (axis: 0 | 1 | 2): readonly [number, number] => {
    const values = spots.map((spot) => spot[axis]);
    return [Math.min(...values), Math.max(...values)];
  };
  const [[west, east], [bottom, top], [north, south]] = [reachOf(0), reachOf(1), reachOf(2)];
  const width = Math.hypot(east - west, south - north);
  const [alongX, alongZ] = width === 0 ? [1, 0] : [(east - west) / width, (south - north) / width];
  const fromWest = ([x, , z]: Spot): number => (x - west) * alongX + (z - north) * alongZ;
  if (width > WIDEST_WINDOW || top - bottom > WIDEST_WINDOW) {
    const start = wrapped(west * alongX + north * alongZ);
    return (spot) => [start + fromWest(spot) / ROOM_METERS, ROOM_COUNT + spot[1] / ROOM_METERS];
  }
  const [column, row] = roomOf([(west + east) / 2, top, (north + south) / 2]);
  return (spot) => [column + (INSIDE * fromWest(spot)) / (width || 1), row + (INSIDE * (spot[1] - bottom)) / (top - bottom || 1)];
}

function facesOf(geometry: BufferGeometry): number[][] {
  const count = geometry.getAttribute("position").count;
  const index = geometry.getIndex();
  const parent = Array.from({ length: count }, (_, vertex) => vertex);
  const rootOf = (vertex: number): number => {
    let root = vertex;
    while (parent[root] !== root) root = requirePresent(parent[root], "face parent");
    parent[vertex] = root;
    return root;
  };
  for (let corner = 0; corner < (index?.count ?? count); corner += 3) {
    const [a, b, c] = [0, 1, 2].map((step) => index?.getX(corner + step) ?? corner + step) as [number, number, number];
    parent[rootOf(b)] = rootOf(a);
    parent[rootOf(c)] = rootOf(a);
  }
  const faces = new Map<number, number[]>();
  for (let vertex = 0; vertex < count; vertex++) {
    const root = rootOf(vertex);
    const face = faces.get(root);
    if (face === undefined) faces.set(root, [vertex]);
    else face.push(vertex);
  }
  return [...faces.values()];
}
