import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BufferGeometry, Matrix4, Vector3 } from "three";
import { startLoader } from "./craftedParts.mjs";

const [folder, target] = process.argv.slice(2);
if (target === undefined) throw new Error("usage: node tools/clothPack.mjs <folder with the swung cloth> <walkCloth.json>");
const SHAPES = 30;
const COLLAR_FADES = 0.035;
const MEETS_OVER = 12;
const FULL = 127;
const SHORTS_UNDER_SHIRT = 0.022;
const BESIDE_THE_HEM = 0.03;
const LOOKS_WITHIN = 0.05;
const CLIPS = ["walk", "kick", "holds"];
const server = await startLoader();
const load = (name) => server.ssrLoadModule(`/src/figure/${name}.ts`);
const [{ createBody }, { clothMoments }, { BONES }] = [await load("body"), await load("clothMoments"), await load("skeleton")];
const body = createBody();
const moments = clothMoments();
await server.close();
const man = JSON.parse(readFileSync("src/figure/bodies/man.json", "utf8"));
const LAYERS = ["shirt", "shorts"];
const cloth = LAYERS.flatMap((name) => { const { held, places } = man.pieces[name]; return held.map((own, index) => ({ name, index, held: own, rest: new Vector3(...[0, 1, 2].map((axis) => places[index * 3 + axis] / man.rounding)) })); });
const own = Object.fromEntries(LAYERS.map((name) => [name, JSON.parse(readFileSync(path.join(folder, CLIPS[0], `${name}.json`), "utf8"))]));
const countOf = (name) => man.pieces[name].held.length;
function swungAt({ name, index }, { swung, slot }) {
  const { places, stands } = own[name];
  const [corners, shares] = stands[index];
  const [flat, from] = [swung[name], slot * places.length];
  const place = new Vector3();
  corners.forEach((corner, turn) => { const at = (from + corner) * 3; place.x += flat[at] * shares[turn]; place.y += flat[at + 2] * shares[turn]; place.z -= flat[at + 1] * shares[turn]; });
  return place;
}
const collar = [...new Set(man.pieces.shirt.faces.rib)].map((corner) => cloth[corner].rest);
const eased = (share) => share * share * (3 - 2 * share);
const freed = cloth.map(({ name, rest }) => (name === "shirt" && rest.y > 1.4 ? eased(Math.min(1, Math.min(...collar.map((place) => place.distanceTo(rest))) / COLLAR_FADES)) : 1));
const shirtFaces = Object.values(man.pieces.shirt.faces).flat();
const cellOf = ({ x, y, z }) => [x, y, z].map((value) => Math.floor(value / LOOKS_WITHIN));
const AROUND = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z])));
function shortsUnderShirt(places) {
  const [shirt, shorts] = [places.slice(0, countOf("shirt")), places.slice(countOf("shirt"))];
  const shape = new BufferGeometry().setFromPoints(shirt).setIndex(shirtFaces);
  shape.computeVertexNormals();
  const cells = new Map();
  shirt.forEach((place, index) => { const name = cellOf(place).join(); cells.set(name, [...(cells.get(name) ?? []), index]); });
  const out = new Vector3();
  const tucked = shorts.map((place) => {
    const [x, y, z] = cellOf(place);
    const near = AROUND.flatMap(([right, up, back]) => cells.get([x + right, y + up, z + back].join()) ?? []);
    const closest = near.reduce((best, index) => { const away = shirt[index].distanceTo(place); return away < best.away ? { index, away } : best; }, { away: LOOKS_WITHIN });
    if (closest.index === undefined) return place;
    out.fromBufferAttribute(shape.getAttribute("normal"), closest.index);
    const off = place.clone().sub(shirt[closest.index]);
    const under = -off.dot(out);
    const aside = off.addScaledVector(out, under).length();
    return under >= SHORTS_UNDER_SHIRT ? place : place.clone().addScaledVector(out, -(SHORTS_UNDER_SHIRT - under) * (1 - eased(Math.min(1, aside / BESIDE_THE_HEM))));
  });
  return [...shirt, ...tucked];
}
const turn = new Matrix4();
function awayIn(pose, swungTo) {
  body.take(pose);
  body.mesh.updateMatrixWorld(true);
  const { bones, boneInverses } = body.mesh.skeleton;
  const moves = BONES.map((_, index) => new Matrix4().multiplyMatrices(bones[index].matrixWorld, boneInverses[index]));
  const row = new Float32Array(cloth.length * 3);
  const places = shortsUnderShirt(cloth.map((spot) => swungAt(spot, swungTo)));
  cloth.forEach((spot, index) => {
    turn.elements.fill(0);
    for (let slot = 0; slot < spot.held.length; slot += 2) { const own = moves[spot.held[slot]].elements; for (let cell = 0; cell < 16; cell++) turn.elements[cell] += (own[cell] * spot.held[slot + 1]) / man.sharesOf; }
    places[index].applyMatrix4(turn.invert()).sub(spot.rest).multiplyScalar(freed[index]).toArray(row, index * 3);
  });
  return row;
}
const jump = (one, other) => { let sum = 0; for (let index = 0; index < one.length; index++) sum += (one[index] - other[index]) ** 2; return Math.sqrt(sum / (one.length / 3)); };
function closed(rows) {
  const over = Math.min(MEETS_OVER, Math.floor(rows.length / 4));
  return rows.map((row, frame) => {
    const fromEnd = Math.min(frame, rows.length - 1 - frame);
    if (fromEnd >= over) return row;
    const share = 0.5 * (1 - (fromEnd + 0.5) / over);
    const across = rows[rows.length - 1 - frame];
    return row.map((value, index) => value * (1 - share) + across[index] * share);
  });
}
const clips = CLIPS.map((clip) => {
  if (!existsSync(path.join(folder, clip, "shirt.swung"))) return { clip, rows: [] };
  const swung = Object.fromEntries(LAYERS.map((name) => { const file = readFileSync(path.join(folder, clip, `${name}.swung`)); return [name, new Float32Array(file.buffer.slice(file.byteOffset, file.byteOffset + file.length))]; }));
  const { poses, isRound } = moments[clip];
  const rows = poses.map((pose, slot) => awayIn(pose, { swung, slot }));
  const steps = rows.slice(1).map((row, index) => jump(row, rows[index]));
  process.stdout.write(`${clip}: ${rows.length} rows, from one to the next ${(Math.max(...steps) * 100).toFixed(2)} cm at most${isRound ? `, over the seam ${(jump(rows[0], rows.at(-1)) * 100).toFixed(2)}` : ""}\n`);
  return { clip, rows: isRound ? closed(rows) : rows };
});
const rows = clips.flatMap((own) => own.rows).map((row) => row.slice());
const frames = rows.length;

const long = cloth.length * 3;
const mean = new Float32Array(long);
for (const row of rows) for (let index = 0; index < long; index++) mean[index] += row[index] / frames;
for (const row of rows) for (let index = 0; index < long; index++) row[index] -= mean[index];
const dot = (one, other) => { let sum = 0; for (let index = 0; index < long; index++) sum += one[index] * other[index]; return sum; };
const whole = rows.reduce((sum, row) => sum + dot(row, row), 0);
const shapes = [];
const shares = rows.map(() => []);
for (let shape = 0; shape < SHAPES; shape++) {
  let own = rows.reduce((most, row) => (dot(row, row) > dot(most, most) ? row : most)).slice();
  for (let pass = 0; pass < 40; pass++) {
    const next = new Float32Array(long);
    for (const row of rows) { const share = dot(row, own); for (let index = 0; index < long; index++) next[index] += row[index] * share; }
    const size = Math.sqrt(dot(next, next));
    own = next.map((value) => value / size);
  }
  rows.forEach((row, frame) => { const share = dot(row, own); shares[frame].push(share); for (let index = 0; index < long; index++) row[index] -= own[index] * share; });
  shapes.push(own);
}
const left = rows.reduce((sum, row) => sum + dot(row, row), 0);
process.stdout.write(`${SHAPES} shapes hold ${((1 - left / whole) * 100).toFixed(1)}% of the motion, off by ${(Math.sqrt(left / frames / cloth.length) * 1000).toFixed(1)} mm as a rule\n`);
const packed = (values) => { const most = values.reduce((top, value) => Math.max(top, Math.abs(value)), 0); return { most: Number(most.toPrecision(6)), bytes: Buffer.from(Int8Array.from(values, (value) => Math.round((value / most) * FULL)).buffer).toString("base64") }; };
writeFileSync(target, JSON.stringify({ clips: Object.fromEntries(clips.map((own) => [own.clip, own.rows.length])), full: FULL, counts: Object.fromEntries(LAYERS.map((name) => [name, countOf(name)])), mean: packed(mean), shapes: shapes.map(packed), shares: shares.map((row) => row.map((value) => Number(value.toPrecision(5)))) }));
