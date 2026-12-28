import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Matrix4, Vector3 } from "three";
import { startLoader } from "./craftedParts.mjs";

const [skinFile, folder] = process.argv.slice(2);
if (folder === undefined) throw new Error("usage: node tools/clothPoses.mjs <whole skin from tools/humanBody.mjs> <folder for the moving meshes>");
export const LEAD_IN = 45;
const LOOPS = 2;
const LEVEL = { left: 0, right: 0 };

const server = await startLoader();
const load = (name) => server.ssrLoadModule(`/src/figure/${name}.ts`);
const [{ createBody }, { createRecordedWalk }, { BONES }] = [await load("body"), await load("recordedWalk"), await load("skeleton")];
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const [clip, man, skin] = [read("src/figure/clips/walk.json"), read("src/figure/bodies/man.json"), read(skinFile)];
const body = createBody();
await server.close();

const pointsOf = ({ places }) => Array.from({ length: places.length / 3 }, (_, index) => new Vector3(places[index * 3], places[index * 3 + 1], places[index * 3 + 2]).divideScalar(man.rounding));
const trianglesOf = ({ faces }) => Object.values(faces).flatMap((own) => own.flatMap((_, index) => (index % 3 === 0 ? [[own[index], own[index + 1], own[index + 2]]] : [])));
const TOO_NEAR = 0.006;
function merged({ rest, held, faces, knit = [] }) {
  const into = rest.map((_, index) => index);
  const home = (index) => { let at = index; while (into[at] !== at) at = into[at]; return at; };
  for (const corners of faces) for (const [from, to] of [[0, 1], [1, 2], [2, 0]]) {
    const [one, other] = [home(corners[from]), home(corners[to])];
    if (one !== other && rest[one].distanceTo(rest[other]) < TOO_NEAR) into[other] = one;
  }
  const kept = rest.map((_, index) => index).filter((index) => home(index) === index);
  const slot = new Map(kept.map((index, place) => [index, place]));
  const stands = rest.map((_, index) => slot.get(home(index)));
  const seen = new Set();
  const whole = faces.map((corners) => corners.map((corner) => stands[corner])).filter((corners) => {
    const name = corners.toSorted((one, other) => one - other).join();
    if (new Set(corners).size < 3 || seen.has(name)) return false;
    seen.add(name);
    return true;
  });
  const sewn = [...new Set(whole.flat())].toSorted((one, other) => one - other);
  const nearest = kept.map((index) => sewn.reduce((best, own, place) => (rest[index].distanceToSquared(rest[kept[own]]) < rest[index].distanceToSquared(rest[kept[sewn[best]]]) ? place : best), 0));
  return {
    rest: sewn.map((own) => rest[kept[own]]), held: sewn.map((own) => held[kept[own]]), faces: whole.map((corners) => corners.map((corner) => nearest[corner])),
    knit: [...new Set(knit.map((corner) => nearest[stands[corner]]))], stands: stands.map((own) => nearest[own]),
  };
}
const meshes = {
  skin: { rest: skin.places.map((place) => new Vector3(...place)), held: skin.held, faces: skin.faces },
  shorts: merged({ rest: pointsOf(man.pieces.shorts), held: man.pieces.shorts.held, faces: trianglesOf(man.pieces.shorts) }),
  shirt: merged({ rest: pointsOf(man.pieces.shirt), held: man.pieces.shirt.held, faces: trianglesOf(man.pieces.shirt), knit: man.pieces.shirt.faces.rib }),
};
const facingOut = (rest, faces) => {
  const middle = rest.reduce((sum, place) => sum.add(place), new Vector3()).divideScalar(rest.length);
  const out = faces.reduce((sum, [a, b, c]) => sum + rest[b].clone().sub(rest[a]).cross(rest[c].clone().sub(rest[a])).dot(rest[a].clone().sub(middle).setY(0)), 0);
  return out > 0 ? faces : faces.map((corners) => corners.toReversed());
};
const upright = ({ x, y, z }) => [x, -z, y];

function movesOf(pose) {
  body.take(pose);
  body.mesh.updateMatrixWorld(true);
  const { bones, boneInverses } = body.mesh.skeleton;
  return BONES.map((_, index) => new Matrix4().multiplyMatrices(bones[index].matrixWorld, boneInverses[index]));
}
function posed({ rest, held }, moves) {
  const [out, part] = [new Vector3(), new Vector3()];
  return rest.map((place, index) => {
    out.set(0, 0, 0);
    const own = held[index];
    for (let slot = 0; slot < own.length; slot += 2) out.addScaledVector(part.copy(place).applyMatrix4(moves[own[slot]]), own[slot + 1] / man.sharesOf);
    return out.clone();
  });
}

const walk = createRecordedWalk();
const frames = clip.frames.length;
const speed = clip.meters / clip.seconds;
const walked = Array.from({ length: frames * LOOPS + 1 }, (_, frame) => movesOf(walk({ moved: frame === 0 ? 0 : clip.meters / frames, speed, groundUnder: LEVEL })));
const eased = (share) => share * share * (3 - 2 * share);
for (const [name, mesh] of Object.entries(meshes)) {
  const first = posed(mesh, walked[0]);
  const still = Array.from({ length: LEAD_IN }, (_, frame) => mesh.rest.map((place, index) => place.clone().lerp(first[index], eased(frame / LEAD_IN))));
  const all = [...still, ...walked.map((moves) => posed(mesh, moves))];
  const head = Buffer.alloc(32);
  head.write("POINTCACHE2\0", 0, "latin1");
  head.writeInt32LE(1, 12);
  head.writeInt32LE(mesh.rest.length, 16);
  head.writeFloatLE(0, 20);
  head.writeFloatLE(1, 24);
  head.writeInt32LE(all.length, 28);
  writeFileSync(path.join(folder, `${name}.pc2`), Buffer.concat([head, Buffer.from(Float32Array.from(all.flatMap((places) => places.flatMap(upright))).buffer)]));
  writeFileSync(path.join(folder, `${name}.json`), JSON.stringify({ places: mesh.rest.map(upright), faces: facingOut(mesh.rest, mesh.faces), knit: mesh.knit ?? [], stands: mesh.stands }));
}
writeFileSync(path.join(folder, "clip.json"), JSON.stringify({ leadIn: LEAD_IN, frames, loops: LOOPS, perSecond: frames / clip.seconds }));
process.stdout.write(`${frames} poses, walked ${LOOPS} times after ${LEAD_IN} frames of leading in\n`);
