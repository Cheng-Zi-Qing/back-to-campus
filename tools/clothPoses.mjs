import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Matrix4, Quaternion, Triangle, Vector3 } from "three";
import { startLoader } from "./craftedParts.mjs";

const [skinFile, folder] = process.argv.slice(2);
if (folder === undefined) throw new Error("usage: node tools/clothPoses.mjs <whole skin from tools/humanBody.mjs> <folder for the moving meshes>");
const PUTS_ON_OVER = 20;
const TAKES_UP_OVER = 45;
const HOLD = { reached: 45, settled: 32 };
const LEVEL = { left: 0, right: 0 };

const server = await startLoader();
const load = (name) => server.ssrLoadModule(`/src/figure/${name}.ts`);
const [{ createBody }, { isDeepUnderShirt }, { clothMoments }, { poseStanding }, { blendPoses, BONES }] = [await load("body"), await load("human"), await load("clothMoments"), await load("poses"), await load("skeleton")];
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const [man, whole] = [read("src/figure/bodies/man.json"), read(skinFile)];
const body = createBody();
await server.close();

const COLLAR_WITHIN = 0.006;
const WAISTBAND_HIGH = 0.025;
const pointsOf = ({ places }) => Array.from({ length: places.length / 3 }, (_, index) => new Vector3(places[index * 3], places[index * 3 + 1], places[index * 3 + 2]).divideScalar(man.rounding));
const meshOf = ({ places, held, faces, cut, groups }) => ({ rest: places.map((place) => new Vector3(...place)), held, faces, cut: cut.map((place) => new Vector3(...place)), groups });

function heldBy({ rest, faces }, places, within = 0.04) {
  const [triangle, spot, share] = [new Triangle(), new Vector3(), new Vector3()];
  const middles = faces.map((corners) => corners.reduce((sum, corner) => sum.add(rest[corner]), new Vector3()).divideScalar(3));
  return places.map((place) => {
    let best = { away: Infinity };
    faces.forEach((corners, face) => {
      if (middles[face].distanceToSquared(place) > within ** 2) return;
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
const spotName = ({ x, y, z }) => [x, y, z].map((value) => Math.round(value * man.rounding)).join();
const drawnSpots = (() => {
  const [spots, corners] = [pointsOf(man.pieces.skin), Object.values(man.pieces.skin.faces).flat()];
  return new Set(corners.filter((_, index) => !corners.slice(index - (index % 3), index - (index % 3) + 3).every((corner) => isDeepUnderShirt(spots[corner]))).map((corner) => spotName(spots[corner])));
})();
const drawnSkin = woven.skin.rest.flatMap((place, index) => (drawnSpots.has(spotName(place)) ? [index] : []));
const atCollar = woven.shirt.rest.flatMap((place, index) => (collar.some((other) => other.distanceTo(place) < COLLAR_WITHIN) ? [[index, 1]] : []));
const topOfShorts = Math.max(...woven.shorts.rest.map(({ y }) => y));
const atWaist = woven.shorts.groups.pinned.filter(([index]) => woven.shorts.rest[index].y > topOfShorts - WAISTBAND_HIGH);
const meshes = {
  skin: { ...withoutHands(woven.skin), drawn: drawnSkin },
  shorts: { ...woven.shorts, groups: { ...woven.shorts.groups, pinned: atWaist }, stands: heldBy(woven.shorts, pointsOf(man.pieces.shorts)) },
  shirt: { ...woven.shirt, groups: { ...woven.shirt.groups, pinned: atCollar }, stands: heldBy(woven.shirt, pointsOf(man.pieces.shirt)) },
};
const WAIST_WITHIN = 0.06;
const threeCornered = (faces) => faces.flatMap((corners) => corners.slice(2).map((corner, index) => [corners[0], corners[index + 1], corner]));
const heldBySkin = (() => {
  const spots = meshes.shorts.groups.pinned.map(([index]) => index);
  const near = heldBy({ ...woven.skin, faces: threeCornered(woven.skin.faces) }, spots.map((index) => woven.shorts.rest[index]), WAIST_WITHIN);
  return spots.map((index, slot) => ({ index, corners: near[slot][0], shares: near[slot][1] }));
})();
const spotOn = (places, { corners, shares }) => corners.reduce((sum, corner, slot) => sum.addScaledVector(places[corner], shares[slot]), new Vector3());
const outOf = (places, { corners }) => places[corners[1]].clone().sub(places[corners[0]]).cross(places[corners[2]].clone().sub(places[corners[0]])).normalize();
function waistOnSkin(places, skin) {
  const pinned = new Map(heldBySkin.map((hold) => {
    const off = woven.shorts.rest[hold.index].clone().sub(spotOn(woven.skin.rest, hold));
    const turn = new Quaternion().setFromUnitVectors(outOf(woven.skin.rest, hold), outOf(skin, hold));
    return [hold.index, spotOn(skin, hold).add(off.applyQuaternion(turn))];
  }));
  return places.map((place, index) => pinned.get(index) ?? place);
}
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

const eased = (share) => share * share * (3 - 2 * share);
const standing = poseStanding({ seconds: 0, groundUnder: LEVEL });
const between = (from, to, steps) => Array.from({ length: steps }, (_, step) => blendPoses(from, to, eased((step + 1) / steps)));

function playedOf({ poses, isRound, loops }) {
  const start = between(standing, poses[0], TAKES_UP_OVER);
  if (isRound) {
    const played = [...start, ...Array.from({ length: loops }, () => poses).flat(), poses[0]];
    const first = PUTS_ON_OVER + start.length + poses.length * (loops - 1);
    return { played: [played], keeps: poses.map((_, index) => first + index), takes: [0] };
  }
  const each = poses.map((pose) => [...between(standing, pose, HOLD.reached), ...Array.from({ length: HOLD.settled }, () => pose)]);
  const long = PUTS_ON_OVER + HOLD.reached + HOLD.settled;
  return { played: each, keeps: poses.map((_, index) => (index + 1) * long - 1), takes: poses.map((_, index) => index * long) };
}

function writeClip(name, moments) {
  const own = path.join(folder, name);
  mkdirSync(own, { recursive: true });
  const { played, keeps, takes } = playedOf(moments);
  const all = played.map((take) => [movesOf(standing), ...take.map(movesOf)]);
  const skins = all.map((take) => take.map((one) => posed(meshes.skin, one)));
  const long = takes.length * PUTS_ON_OVER + played.flat().length;
  for (const [piece, mesh] of Object.entries(meshes)) {
    const frames = all.flatMap((take, turn) => {
      const [first, ...moved] = piece === "skin" ? skins[turn] : take.map((one, frame) => (piece === "shorts" ? waistOnSkin(posed(mesh, one), skins[turn][frame]) : posed(mesh, one)));
      return [...Array.from({ length: PUTS_ON_OVER }, (_, frame) => mesh.rest.map((place, index) => place.clone().lerp(first[index], eased(frame / PUTS_ON_OVER)))), ...moved];
    });
    const head = Buffer.alloc(32);
    head.write("POINTCACHE2\0", 0, "latin1");
    head.writeInt32LE(1, 12);
    head.writeInt32LE(mesh.rest.length, 16);
    head.writeFloatLE(0, 20);
    head.writeFloatLE(1, 24);
    head.writeInt32LE(frames.length, 28);
    writeFileSync(path.join(own, `${piece}.pc2`), Buffer.concat([head, ...frames.map((places) => Buffer.from(Float32Array.from(places.flatMap(upright)).buffer))]));
    writeFileSync(path.join(own, `${piece}.json`), JSON.stringify({ places: mesh.rest.map(upright), faces: facingOut(mesh.rest, mesh.faces), cut: mesh.cut.map(upright), groups: mesh.groups, drawn: mesh.drawn, stands: mesh.stands }));
  }
  writeFileSync(path.join(own, "clip.json"), JSON.stringify({ isRound: moments.isRound, last: long - 1, keeps, takes, perSecond: moments.perSecond }));
  process.stdout.write(`${name}: ${keeps.length} poses kept of ${long} frames\n`);
}
for (const [name, moments] of Object.entries(clothMoments())) writeClip(name, moments);
