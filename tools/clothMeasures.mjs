import { Vector3 } from "three";

const PIXEL = 0.004;
const RIGHT_BEHIND = 0.03;
const AHEAD_AT_LEAST = 0.0005;
const NONE = Number.POSITIVE_INFINITY;

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

export function viewFrom({ around, up }) {
  const toEye = new Vector3(Math.sin(around) * Math.cos(up), Math.sin(up), Math.cos(around) * Math.cos(up));
  const right = new Vector3(Math.cos(around), 0, -Math.sin(around));
  return { right, over: toEye.clone().cross(right), toEye };
}

function seenBy({ right, over, toEye }, places) {
  const seen = new Float32Array(places.length);
  for (let from = 0; from < places.length; from += 3) {
    const [x, y, z] = [places[from], places[from + 1], places[from + 2]];
    seen[from] = (x * right.x + y * right.y + z * right.z) / PIXEL;
    seen[from + 1] = (x * over.x + y * over.y + z * over.z) / PIXEL;
    seen[from + 2] = -(x * toEye.x + y * toEye.y + z * toEye.z);
  }
  return seen;
}

function frameOf(seen) {
  const edge = [NONE, NONE, -NONE, -NONE];
  for (let from = 0; from < seen.length; from += 3) {
    edge[0] = Math.min(edge[0], seen[from]); edge[1] = Math.min(edge[1], seen[from + 1]);
    edge[2] = Math.max(edge[2], seen[from]); edge[3] = Math.max(edge[3], seen[from + 1]);
  }
  const [left, low] = [Math.floor(edge[0]), Math.floor(edge[1])];
  return { left, low, wide: Math.ceil(edge[2]) - left + 1, high: Math.ceil(edge[3]) - low + 1 };
}

function eachPixel(corners, { left, low, wide, high }, paint) {
  const [a, b, c] = corners;
  const whole = cross(a, b, c);
  if (Math.abs(whole) < 1e-9) return;
  const [fromX, toX] = [Math.max(left, Math.ceil(Math.min(a[0], b[0], c[0]))), Math.min(left + wide - 1, Math.floor(Math.max(a[0], b[0], c[0])))];
  const [fromY, toY] = [Math.max(low, Math.ceil(Math.min(a[1], b[1], c[1]))), Math.min(low + high - 1, Math.floor(Math.max(a[1], b[1], c[1])))];
  for (let y = fromY; y <= toY; y++) for (let x = fromX; x <= toX; x++) {
    const at = [x, y];
    const [one, two, three] = [cross(b, c, at) / whole, cross(c, a, at) / whole, cross(a, b, at) / whole];
    if (one >= 0 && two >= 0 && three >= 0) paint((y - low) * wide + x - left, one * a[2] + two * b[2] + three * c[2]);
  }
}

export function layersOf({ places, faces, coveredBy, covers, behind }, view) {
  const seen = seenBy(view, places);
  const frame = frameOf(seen);
  const nearest = new Float32Array(frame.wide * frame.high).fill(NONE);
  const nearestFace = new Int32Array(nearest.length).fill(-1);
  const cloths = [...new Set(covers)].filter((name) => name > 0);
  const over = new Map(cloths.map((name) => [name, new Float32Array(nearest.length).fill(NONE)]));
  const cornerOf = (corner) => [seen[corner * 3], seen[corner * 3 + 1], seen[corner * 3 + 2] + (behind?.[corner] ?? 0)];
  for (let face = 0; face < faces.length / 3; face++) {
    const corners = [cornerOf(faces[face * 3]), cornerOf(faces[face * 3 + 1]), cornerOf(faces[face * 3 + 2])];
    if (cross(...corners) <= 0) continue;
    const sheet = over.get(covers[face]);
    eachPixel(corners, frame, (pixel, away) => {
      if (away < nearest[pixel]) [nearest[pixel], nearestFace[pixel]] = [away, face];
      if (sheet !== undefined && away < sheet[pixel]) sheet[pixel] = away;
    });
  }
  const isThrough = (pixel) => {
    const cloth = nearestFace[pixel] < 0 ? 0 : coveredBy[nearestFace[pixel]];
    if (cloth === 0) return 0;
    const behind = over.get(cloth)[pixel] - nearest[pixel];
    return behind > AHEAD_AT_LEAST && behind < RIGHT_BEHIND ? cloth : 0;
  };
  return { frame, nearest, nearestFace, cloths, isThrough };
}

export function comesThrough(shape, view) {
  const { nearestFace, cloths, isThrough } = layersOf(shape, view);
  const shown = new Map(cloths.map((name) => [name, new Map()]));
  nearestFace.forEach((face, pixel) => {
    const own = shown.get(isThrough(pixel));
    if (own !== undefined) own.set(face, (own.get(face) ?? 0) + PIXEL * PIXEL);
  });
  return shown;
}

export function turnsAround(spot, places, faces) {
  let turns = 0;
  const [x, y, z] = spot;
  for (let from = 0; from < faces.length; from += 3) {
    const [a, b, c] = [faces[from] * 3, faces[from + 1] * 3, faces[from + 2] * 3];
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [places[a] - x, places[a + 1] - y, places[a + 2] - z, places[b] - x, places[b + 1] - y, places[b + 2] - z, places[c] - x, places[c + 1] - y, places[c + 2] - z];
    const [la, lb, lc] = [Math.sqrt(ax * ax + ay * ay + az * az), Math.sqrt(bx * bx + by * by + bz * bz), Math.sqrt(cx * cx + cy * cy + cz * cz)];
    const solid = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    turns += Math.atan2(solid, la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (bx * cx + by * cy + bz * cz) * la + (cx * ax + cy * ay + cz * az) * lb);
  }
  return turns / (2 * Math.PI);
}

export function loopsOf(places, faces) {
  const spotOf = (corner) => [0, 1, 2].map((axis) => places[corner * 3 + axis].toFixed(4)).join();
  const edges = new Map();
  for (let from = 0; from < faces.length; from += 3) for (const [one, other] of [[0, 1], [1, 2], [2, 0]]) {
    const ends = [faces[from + one], faces[from + other]];
    const name = ends.map(spotOf).toSorted().join("|");
    edges.set(name, edges.has(name) ? undefined : ends);
  }
  const next = new Map([...edges.values()].filter(Boolean).map(([one, other]) => [spotOf(one), other]));
  const loops = [];
  while (next.size > 0) {
    const loop = [];
    let [name] = next.keys();
    while (next.has(name)) { const corner = next.get(name); next.delete(name); loop.push(corner); name = spotOf(corner); }
    loops.push(loop);
  }
  return loops;
}

const EVENED_OVER = 4;
export function raggedness(places, loop) {
  const at = loop.map((corner) => new Vector3().fromArray(places, corner * 3));
  const evened = at.map((_, index) => Array.from({ length: EVENED_OVER * 2 + 1 }, (_unused, off) => at[(index + off - EVENED_OVER + at.length) % at.length]).reduce((sum, place) => sum.add(place), new Vector3()).divideScalar(EVENED_OVER * 2 + 1));
  const longOf = (line) => line.reduce((sum, place, index) => sum + place.distanceTo(line[(index + 1) % line.length]), 0);
  return longOf(at) / longOf(evened) - 1;
}

export function normalsAndAreas(places, faces) {
  const [normals, areas] = [new Float32Array(places.length), new Float32Array(places.length / 3)];
  const [a, b, c, one, other] = Array.from({ length: 5 }, () => new Vector3());
  for (let from = 0; from < faces.length; from += 3) {
    const corners = [faces[from], faces[from + 1], faces[from + 2]];
    [a, b, c].forEach((place, turn) => place.fromArray(places, corners[turn] * 3));
    const across = one.subVectors(b, a).cross(other.subVectors(c, a));
    for (const corner of corners) { normals[corner * 3] += across.x; normals[corner * 3 + 1] += across.y; normals[corner * 3 + 2] += across.z; areas[corner] += across.length() / 6; }
  }
  for (let from = 0; from < normals.length; from += 3) one.fromArray(normals, from).normalize().toArray(normals, from);
  return { normals, areas };
}

export function liesUnder({ place, way, reach }, { places, faces }) {
  const [a, one, other, p, t, q] = Array.from({ length: 6 }, () => new Vector3());
  for (let from = 0; from < faces.length; from += 3) {
    a.fromArray(places, faces[from] * 3);
    one.fromArray(places, faces[from + 1] * 3).sub(a);
    other.fromArray(places, faces[from + 2] * 3).sub(a);
    p.crossVectors(way, other);
    const facing = one.dot(p);
    if (Math.abs(facing) < 1e-12) continue;
    const u = t.subVectors(place, a).dot(p) / facing;
    if (u < 0 || u > 1) continue;
    const v = way.dot(q.crossVectors(t, one)) / facing;
    const away = other.dot(q) / facing;
    if (v >= 0 && u + v <= 1 && away > 0 && away < reach) return true;
  }
  return false;
}
