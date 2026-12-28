import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Matrix4, Triangle, Vector3 } from "three";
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
const [clip, man, whole] = [read("src/figure/clips/walk.json"), read("src/figure/bodies/man.json"), read(skinFile)];
const body = createBody();
await server.close();

const COLLAR_WITHIN = 0.006;
const pointsOf = ({ places }) => Array.from({ length: places.length / 3 }, (_, index) => new Vector3(places[index * 3], places[index * 3 + 1], places[index * 3 + 2]).divideScalar(man.rounding));
const meshOf = ({ places, held, faces }) => ({ rest: places.map((place) => new Vector3(...place)), held, faces });

function heldBy({ rest, faces }, places) {
  const [triangle, spot, share] = [new Triangle(), new Vector3(), new Vector3()];
  const middles = faces.map((corners) => corners.reduce((sum, corner) => sum.add(rest[corner]), new Vector3()).divideScalar(3));
  return places.map((place) => {
    let best = { away: Infinity };
    faces.forEach((corners, face) => {
      if (middles[face].distanceToSquared(place) > 0.0016) return;
      triangle.set(rest[corners[0]], rest[corners[1]], rest[corners[2]]).closestPointToPoint(place, spot);
      const away = spot.distanceToSquared(place);
      if (away < best.away) best = { away, corners, shares: triangle.getBarycoord(spot, share)?.toArray() ?? [1, 0, 0] };
    });
    if (best.corners === undefined) throw new Error(`no cloth under ${place.toArray().join()}`);
    return [best.corners, best.shares.map((value) => Number(value.toFixed(4)))];
  });
}
const woven = Object.fromEntries(["skin", "shorts", "shirt"].map((name) => [name, meshOf(whole[name])]));
const collar = [...new Set(man.pieces.shirt.faces.rib)].map((corner) => pointsOf(man.pieces.shirt)[corner]);
const RUBS = ["leftHand", "rightHand", "leftForearm", "rightForearm"].map((bone) => BONES.indexOf(bone));
const withoutHands = ({ faces, held, ...mesh }) => ({ ...mesh, held, faces: faces.filter((corners) => !corners.every((corner) => RUBS.includes(held[corner][0]))) });
const meshes = {
  skin: withoutHands(woven.skin),
  shorts: { ...woven.shorts, knit: [], stands: heldBy(woven.shorts, pointsOf(man.pieces.shorts)) },
  shirt: { ...woven.shirt, knit: woven.shirt.rest.flatMap((place, index) => (collar.some((other) => other.distanceTo(place) < COLLAR_WITHIN) ? [index] : [])), stands: heldBy(woven.shirt, pointsOf(man.pieces.shirt)) },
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
