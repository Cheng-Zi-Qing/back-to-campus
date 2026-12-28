import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Matrix4, Vector3 } from "three";
import { startLoader } from "./craftedParts.mjs";

const [folder, target] = process.argv.slice(2);
if (target === undefined) throw new Error("usage: node tools/clothPack.mjs <folder with the swung cloth> <walkCloth.json>");
const SHAPES = 18;
const COLLAR_FADES = 0.035;
const MEETS_OVER = 12;
const FULL = 127;
const server = await startLoader();
const load = (name) => server.ssrLoadModule(`/src/figure/${name}.ts`);
const [{ createBody }, { createRecordedWalk }, { BONES }] = [await load("body"), await load("recordedWalk"), await load("skeleton")];
const body = createBody();
await server.close();
const [clip, man] = ["src/figure/clips/walk.json", "src/figure/bodies/man.json"].map((file) => JSON.parse(readFileSync(file, "utf8")));
const { frames, leadIn, loops } = JSON.parse(readFileSync(path.join(folder, "clip.json"), "utf8"));
const LAYERS = ["shirt", "shorts"];
const FIRST = leadIn + frames * loops - frames - 20;

const swung = Object.fromEntries(LAYERS.map((name) => { const file = readFileSync(path.join(folder, `${name}.swung`)); return [name, new Float32Array(file.buffer.slice(file.byteOffset, file.byteOffset + file.length))]; }));
const cloth = LAYERS.flatMap((name) => { const { held, places } = man.pieces[name]; return held.map((own, index) => ({ name, index, held: own, rest: new Vector3(...[0, 1, 2].map((axis) => places[index * 3 + axis] / man.rounding)) })); });
const stands = Object.fromEntries(LAYERS.map((name) => [name, JSON.parse(readFileSync(path.join(folder, `${name}.json`), "utf8")).stands]));
const spotsIn = Object.fromEntries(LAYERS.map((name) => [name, Math.max(...stands[name]) + 1]));
const countOf = (name) => man.pieces[name].held.length;
const restsOf = Object.fromEntries(LAYERS.map((name) => [name, JSON.parse(readFileSync(path.join(folder, `${name}.json`), "utf8")).places.map(([x, y, z]) => new Vector3(x, z, -y))]));
const swungAt = ({ name, index }, frame) => { const at = ((frame - FIRST) * spotsIn[name] + index) * 3; const flat = swung[name]; return new Vector3(flat[at], flat[at + 2], -flat[at + 1]); };

const firstOf = new Map();
for (const spot of cloth) { const name = `${spot.name} ${stands[spot.name][spot.index]}`; if (!firstOf.has(name)) firstOf.set(name, { slot: stands[spot.name][spot.index], rest: restsOf[spot.name][stands[spot.name][spot.index]] }); }
const holders = cloth.map((spot) => firstOf.get(`${spot.name} ${stands[spot.name][spot.index]}`));
const collar = [...new Set(man.pieces.shirt.faces.rib)].map((corner) => cloth[corner].rest);
const eased = (share) => share * share * (3 - 2 * share);
const freed = cloth.map(({ name, rest }) => (name === "shirt" && rest.y > 1.4 ? eased(Math.min(1, Math.min(...collar.map((place) => place.distanceTo(rest))) / COLLAR_FADES)) : 1));
const walk = createRecordedWalk();
const pose = (frame) => walk({ moved: frame === 0 ? 0 : clip.meters / frames, speed: clip.meters / clip.seconds, groundUnder: { left: 0, right: 0 } });
const rows = [];
const sizes = [];
const turn = new Matrix4();
for (let frame = 0; frame < frames; frame++) {
  body.take(pose(frame));
  body.mesh.updateMatrixWorld(true);
  const { bones, boneInverses } = body.mesh.skeleton;
  const moves = BONES.map((_, index) => new Matrix4().multiplyMatrices(bones[index].matrixWorld, boneInverses[index]));
  const row = new Float32Array(cloth.length * 3);
  cloth.forEach((spot, index) => {
    turn.elements.fill(0);
    for (let slot = 0; slot < spot.held.length; slot += 2) { const own = moves[spot.held[slot]].elements; for (let cell = 0; cell < 16; cell++) turn.elements[cell] += (own[cell] * spot.held[slot + 1]) / man.sharesOf; }
    const holder = holders[index];
    const place = swungAt({ name: spot.name, index: holder.slot }, leadIn + frames * (loops - 1) + frame);
    sizes.push(place.distanceTo(holder.rest.clone().applyMatrix4(turn)));
    place.applyMatrix4(turn.invert()).sub(holder.rest).multiplyScalar(freed[index]).toArray(row, index * 3);
  });
  rows.push(row);
}
const jump = (one, other) => { let sum = 0; for (let index = 0; index < one.length; index++) sum += (one[index] - other[index]) ** 2; return Math.sqrt(sum / (one.length / 3)); };
const within = rows.slice(1).map((row, index) => jump(row, rows[index]));
const seam = jump(rows[0], rows.at(-1));
for (let frame = 0; frame < MEETS_OVER; frame++) {
  const share = 0.5 * (1 - (frame + 0.5) / MEETS_OVER);
  const [head, tail] = [rows[frame], rows[frames - 1 - frame]];
  const [one, other] = [head.slice(), tail.slice()];
  for (let index = 0; index < head.length; index++) { head[index] = one[index] * (1 - share) + other[index] * share; tail[index] = other[index] * (1 - share) + one[index] * share; }
}
sizes.sort((one, other) => one - other);
process.stdout.write(`cloth away from the still drape: half within ${(sizes[sizes.length >> 1] * 100).toFixed(1)} cm, nine in ten within ${(sizes[Math.floor(sizes.length * 0.9)] * 100).toFixed(1)}, all within ${(sizes.at(-1) * 100).toFixed(1)}; from frame to frame ${(Math.max(...within) * 100).toFixed(2)} cm at most, over the seam ${(seam * 100).toFixed(2)}\n`);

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
writeFileSync(target, JSON.stringify({ frames, full: FULL, counts: Object.fromEntries(LAYERS.map((name) => [name, countOf(name)])), mean: packed(mean), shapes: shapes.map(packed), shares: shares.map((row) => row.map((value) => Number(value.toPrecision(5)))) }));
