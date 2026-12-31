import { readFileSync, writeFileSync } from "node:fs";
import { Matrix4, Quaternion, Vector3 } from "three";
import { comesThrough, liesUnder, loopsOf, normalsAndAreas, raggedness, turnsAround, viewFrom } from "./clothMeasures.mjs";
import { paintMoment } from "./clothPicture.mjs";
import { startLoader } from "./craftedParts.mjs";

const TICK = 1 / 60;
const [SHIRT, SHORTS] = [1, 2];
const asked = (name) => process.argv.find((word) => word.startsWith(`--${name}=`))?.slice(name.length + 3);
const LOOKED_AT_EVERY = Number(asked("every") ?? 8);
const kept = asked("keep");
const isWithoutLayers = process.argv.includes("--without-layers");
const pictures = asked("pictures");
const REACH = 0.09;
const CHANGES_FOR = 0.6;
const SPARED = 10;
const PRESSED_IN = 0.005;
const FLESH_YIELDS = 0.03;
const FACES_IT = -0.2;
const VIEWS = [-0.6, 0, 0.6].flatMap((up) => Array.from({ length: 8 }, (_, turn) => ({ around: (turn / 8) * Math.PI * 2, up })));
const TRUNK = { from: 0.6, to: 1.4, outer: 0.2 };
const TAIL = { high: 0.03, behind: 0.06, above: 0.09, onTheSeat: 0.035, lifted: 40 };
const SLEEVE = { from: 0.05, within: 0.03, deeper: 0.002 };
const LIMITS = {
  body: { name: "body in itself", unit: "cm2", most: 5, digits: 0 }, arms: { name: "arm in clothes", unit: "cm2", most: 1, digits: 1 }, skin: { name: "skin shows", unit: "cm2", most: 0.3, digits: 1 }, shorts: { name: "shorts show", unit: "cm2", most: 0.3, digits: 1 },
  tail: { name: "tail stands out", unit: "%", most: 10, digits: 0 }, hem: { name: "ragged hem", unit: "%", most: 10, digits: 0 }, sleeve: { name: "sleeve in side", unit: "%", most: 1, digits: 1 }, jump: { name: "cloth jumps", unit: "cm", most: 3, digits: 1 },
};

const EAST = -Math.PI / 2;
const go = { forward: 1 };
const skate = { forward: 1, isRunning: true };
const DROP = 1.8;
const ON_FOOT = new Set(["stand", "walk"]);
const RUNS = [
  { from: { x: -45, y: 0, z: 0 }, does: [["stand", 1, {}], ["walk", 3, go], ["stand", 1, {}], ["jump standing", 1, { hops: true }], ["walk", 1.5, go], ["jump walking", 1, { ...go, hops: true }], ["walk", 1, go]] },
  { from: { x: -45, y: 0, z: 0 }, does: [["walk", 1.5, go], ["push off", 3, skate], ["roll", 2, skate], ["turn left", 1.5, { ...skate, turns: 1.4 }], ["turn right", 1.5, { ...skate, turns: -1.4 }], ["roll", 1, skate], ["jump on the board", 1.2, { ...skate, hops: true }], ["roll", 1, skate], ["walk", 2, go], ["stand", 1, {}]] },
  { from: { x: -45, y: DROP, z: 0 }, ledge: true, does: [["push off", 3, skate], ["roll", 3, skate], ["stand", 1.5, {}]] },
];

const server = await startLoader();
const load = (name) => server.ssrLoadModule(`/src/${name}.ts`);
const [{ createBody, bodySteps }, { createMovement }, { createCampusBody }, { BONES, JOINTS }] = [await load("figure/body"), await load("figure/movement"), await load("physics/campusBody"), await load("figure/skeleton")];
const riding = await load("figure/poses");
const man = JSON.parse(readFileSync("src/figure/bodies/man.json", "utf8"));
const body = createBody();
const swung = body.mesh.material;
const parts = bodySteps()[0]();
await server.close();

const textureOf = (material) => { const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" }; material.onBeforeCompile(shader); return shader.uniforms.swungCloth.value.image.data; };
const away = textureOf(swung);

function drawnOf(geometries) {
  const points = { rest: [], normal: [], bones: [], shares: [], on: [], by: [], kind: [], behind: [] };
  const [faces, covers] = [[], []];
  for (const part of geometries) {
    const from = points.rest.length / 3;
    const [worn, by] = [part.getAttribute("aWorn").getX(0), part.getAttribute("aHungBy").getX(0)];
    const isShorts = Math.abs(worn) > 0.8 && Math.abs(worn) < 0.9;
    const cover = worn < 0 || by <= 0 ? 0 : isShorts ? SHORTS : worn > 0.95 ? SHIRT : 0;
    const add = (into, name) => { for (const value of part.getAttribute(name).array) into.push(value); };
    add(points.rest, "position"); add(points.normal, "normal"); add(points.bones, "skinIndex"); add(points.shares, "skinWeight"); add(points.on, "aHungOn"); add(points.by, "aHungBy"); add(points.behind, "aBehind"); if (isWithoutLayers) points.behind.fill(0);
    for (let corner = 0; corner < part.getAttribute("position").count; corner++) points.kind.push(worn);
    const own = [...part.getIndex().array];
    for (const corner of own) faces.push(corner + from);
    for (let face = 0; face < own.length / 3; face++) covers.push(cover);
  }
  return { points: Object.fromEntries(Object.entries(points).map(([name, values]) => [name, Float32Array.from(values)])), faces, covers };
}
const drawn = drawnOf(parts);
const count = drawn.points.kind.length;
const facesOver = (cloth) => ({ places: drawn.points.rest, faces: drawn.covers.flatMap((cover, face) => (cover === cloth ? drawn.faces.slice(face * 3, face * 3 + 3) : [])) });
const [shirtOver, shortsOver] = [facesOver(SHIRT), facesOver(SHORTS)];
const cornersCovered = Array.from({ length: count }, (_, corner) => {
  const [kind, y] = [drawn.points.kind[corner], drawn.points.rest[corner * 3 + 1]];
  const isShorts = Math.abs(kind - 0.85) < 0.01;
  if (isShorts) return SHIRT;
  if (kind !== 0 || y < 0.45 || y > 1.52) return 0;
  const ask = { place: new Vector3().fromArray(drawn.points.rest, corner * 3), way: new Vector3().fromArray(drawn.points.normal, corner * 3).normalize(), reach: REACH };
  if (liesUnder(ask, shortsOver)) return SHORTS;
  return liesUnder(ask, shirtOver) ? SHIRT : 0;
});
const coveredBy = drawn.covers.map((_, face) => { const [a, b, c] = [0, 1, 2].map((turn) => cornersCovered[drawn.faces[face * 3 + turn]]); return a === b && b === c ? a : 0; });
const isShortsFace = drawn.covers.map((cover) => cover === SHORTS);

const pieceOf = (name) => {
  const { held, places, faces } = man.pieces[name];
  const flat = Object.values(faces).flat();
  const rest = Float32Array.from(places, (value) => value / man.rounding);
  const four = (pick) => Float32Array.from(held.flatMap((own) => Array.from({ length: 4 }, (_, slot) => (pick === 0 ? own[slot * 2] ?? 0 : (own[slot * 2 + 1] ?? 0) / man.sharesOf))));
  return { rest, faces: flat, bones: four(0), shares: four(1) };
};
const [skin, shirt, shorts] = ["skin", "shirt", "shorts"].map(pieceOf);
const clothFrom = { shirt: 0, shorts: shirt.rest.length / 3 };

const matrices = () => { const { bones, boneInverses } = body.mesh.skeleton; return BONES.map((_, index) => new Matrix4().multiplyMatrices(bones[index].matrixWorld, boneInverses[index]).elements); };
function moved({ rest, bones, shares }, offset, moves) {
  const places = new Float32Array(rest.length);
  for (let point = 0; point < rest.length / 3; point++) {
    const [dx, dy, dz] = offset(point);
    const [x, y, z] = [rest[point * 3] + dx, rest[point * 3 + 1] + dy, rest[point * 3 + 2] + dz];
    for (let slot = 0; slot < 4; slot++) {
      const share = shares[point * 4 + slot];
      if (share === 0) continue;
      const move = moves[bones[point * 4 + slot]];
      for (let axis = 0; axis < 3; axis++) places[point * 3 + axis] += share * (move[axis] * x + move[4 + axis] * y + move[8 + axis] * z + move[12 + axis]);
    }
  }
  return places;
}
const STILL = [0, 0, 0];
const hungAt = (point) => {
  const sum = [0, 0, 0];
  for (let slot = 0; slot < 3; slot++) { const by = drawn.points.by[point * 3 + slot]; if (by > 0) for (let axis = 0; axis < 3; axis++) sum[axis] += away[drawn.points.on[point * 3 + slot] * 4 + axis] * by; }
  return sum;
};
const awayFrom = (from) => (point) => [away[(from + point) * 4], away[(from + point) * 4 + 1], away[(from + point) * 4 + 2]];
const distance = (one, a, other, b) => Math.hypot(one[a * 3] - other[b * 3], one[a * 3 + 1] - other[b * 3 + 1], one[a * 3 + 2] - other[b * 3 + 2]);
const nearestOf = (places, point, others, among) => among.reduce((best, other) => { const far = distance(places, point, others, other); return far < best.far ? { other, far } : best; }, { other: -1, far: Number.POSITIVE_INFINITY });
const pointsWhere = ({ rest }, holds) => Array.from({ length: rest.length / 3 }, (_, point) => point).filter((point) => holds(rest[point * 3], rest[point * 3 + 1], rest[point * 3 + 2], point));

const HANDS = new Set(BONES.flatMap((name, index) => (/Hand|Finger|Thumb|head|neck/i.test(name) ? [index] : [])));
const ARMS = new Set(BONES.flatMap((name, index) => (/Arm$|Forearm$/.test(name) ? [index] : [])));
const trunkSkin = pointsWhere(skin, (x, y, _, point) => point % 2 === 0 && y > TRUNK.from && y < TRUNK.to && Math.abs(x) < TRUNK.outer && !HANDS.has(skin.bones[point * 4]));
const allShorts = pointsWhere(shorts, () => true);
const lowest = Math.min(...pointsWhere(shirt, () => true).map((point) => shirt.rest[point * 3 + 1]));
const allShirt = pointsWhere(shirt, () => true);
const tail = pointsWhere(shirt, (_, y, z) => y < lowest + TAIL.high && z > TAIL.behind).map((hem) => ({ hem, above: allShirt.reduce((best, point) => { const off = Math.hypot(shirt.rest[point * 3] - shirt.rest[hem * 3], shirt.rest[point * 3 + 1] - shirt.rest[hem * 3 + 1] - TAIL.above, shirt.rest[point * 3 + 2] - shirt.rest[hem * 3 + 2]); return off < best.off ? { off, point } : best; }, { off: 9 }).point }));
const hemLoop = loopsOf(shirt.rest, shirt.faces).filter((loop) => loop.every((corner) => shirt.rest[corner * 3 + 1] < lowest + 0.1)).toSorted((one, other) => other.length - one.length)[0];
const isOfArm = (point) => ARMS.has(shirt.bones[point * 4]);
const side = allShirt.filter((point) => !isOfArm(point));
const sleeve = allShirt.filter((point) => isOfArm(point) && nearestOf(shirt.rest, point, shirt.rest, side).far > SLEEVE.from);

const isNextTo = (one, other) => one === other || JOINTS[BONES[one]].parent === BONES[other] || JOINTS[BONES[other]].parent === BONES[one];
const everySkin = pointsWhere(skin, () => true);
function isCrease(point, places, normals) {
  const facing = everySkin.filter((other) => [0, 1, 2].reduce((sum, axis) => sum + normals[point * 3 + axis] * normals[other * 3 + axis], 0) < FACES_IT);
  const { other, far } = nearestOf(places, point, places, facing);
  return other >= 0 && isNextTo(skin.bones[point * 4], skin.bones[other * 4]) && far < FLESH_YIELDS;
}
const lowerArms = pointsWhere(skin, (_, __, ___, point) => point % 2 === 0 && /Forearm$|Hand$/.test(BONES[skin.bones[point * 4]]));
function armsInCloth(places, { shirtAt, shortsAt }) {
  const { areas } = normalsAndAreas(places, skin.faces);
  const sheets = [[shirtAt, shirt, side], [shortsAt, shorts, allShorts]].map(([at, piece, among]) => ({ at, among, normals: normalsAndAreas(at, piece.faces).normals }));
  return lowerArms.filter((point) => sheets.some(({ at, among, normals }) => {
    const { other, far } = nearestOf(places, point, at, among);
    return far < SLEEVE.within && [0, 1, 2].reduce((sum, axis) => sum + (places[point * 3 + axis] - at[other * 3 + axis]) * normals[other * 3 + axis], 0) < -SLEEVE.deeper;
  })).reduce((sum, point) => sum + areas[point] * 2, 0);
}

function pressedIn(places) {
  const { normals, areas } = normalsAndAreas(places, skin.faces);
  return trunkSkin.map((point) => [turnsAround([0, 1, 2].map((axis) => places[point * 3 + axis] + normals[point * 3 + axis] * PRESSED_IN), places, skin.faces) > 0.5 && !isCrease(point, places, normals), areas[point] * 2]);
}

function isClothBeneath(face, places) {
  const [a, b, c] = [0, 1, 2].map((turn) => new Vector3().fromArray(places, drawn.faces[face * 3 + turn] * 3));
  const inward = b.clone().sub(a).cross(c.clone().sub(a)).normalize().negate();
  return liesUnder({ place: a.add(b).add(c).divideScalar(3), way: inward, reach: SLEEVE.within * 2 }, { places, faces: (coveredBy[face] === SHIRT ? shirtOver : shortsOver).faces });
}

function shownIn(places) {
  const beneath = new Map();
  const isThrough = (face) => { if (!beneath.has(face)) beneath.set(face, isClothBeneath(face, places)); return beneath.get(face); };
  const sums = { skin: { most: 0 }, shorts: { most: 0 } };
  for (const at of VIEWS) {
    const shown = comesThrough({ places, faces: drawn.faces, coveredBy, covers: drawn.covers, behind: drawn.points.behind }, viewFrom(at));
    const [own, spots] = [{ skin: 0, shorts: 0 }, { skin: new Vector3(), shorts: new Vector3() }];
    for (const faces of shown.values()) for (const [face, area] of faces) { if (!isThrough(face)) continue; const what = isShortsFace[face] ? "shorts" : "skin"; own[what] += area; spots[what].addScaledVector(new Vector3().fromArray(drawn.points.rest, drawn.faces[face * 3] * 3), area); }
    for (const what of ["skin", "shorts"]) if (own[what] > sums[what].most) sums[what] = { most: own[what], at, spot: spots[what].divideScalar(own[what]) };
  }
  return sums;
}

function tailOut(shirtAt, shortsAt, down) {
  const out = tail.filter(({ hem, above }) => {
    if (nearestOf(shirtAt, hem, shortsAt, allShorts).far < TAIL.onTheSeat) return false;
    const falls = new Vector3().fromArray(shirtAt, hem * 3).sub(new Vector3().fromArray(shirtAt, above * 3));
    return (falls.angleTo(down) * 180) / Math.PI > TAIL.lifted;
  });
  return (out.length / tail.length) * 100;
}

function sleeveInSide(shirtAt) {
  const { normals } = normalsAndAreas(shirtAt, shirt.faces);
  const inside = sleeve.filter((point) => {
    const { other, far } = nearestOf(shirtAt, point, shirtAt, side);
    if (far > SLEEVE.within) return false;
    return [0, 1, 2].reduce((sum, axis) => sum + (shirtAt[point * 3 + axis] - shirtAt[other * 3 + axis]) * normals[other * 3 + axis], 0) < -SLEEVE.deeper;
  });
  return (inside.length / sleeve.length) * 100;
}

const area = { west: -64, east: 64, north: -64, south: 64 };
const LEDGE_TO = -20;
const atRest = new Set();
{
  const move = createMovement(() => 0, "recorded");
  const still = move({ motion: { way: "foot", hasBoard: false, velocity: { x: 0, y: 0, z: 0 }, thrust: { x: 0, y: 9.81, z: 0 }, kick: 0, isGrounded: true, landedAt: 0 }, spot: { x: 0, y: 0, z: 0 }, heading: 0, seconds: TICK });
  body.take(still.pose, still.swing);
  body.mesh.updateMatrixWorld(true);
  pressedIn(moved(skin, () => STILL, matrices())).forEach(([isIn], index) => { if (isIn) atRest.add(index); });
}

function measure(stance) {
  body.mesh.updateMatrixWorld(true);
  const moves = matrices();
  const down = new Vector3(0, -1, 0).applyQuaternion(stance.turn.clone().invert());
  const [shirtAt, shortsAt] = [moved(shirt, awayFrom(clothFrom.shirt), moves), moved(shorts, awayFrom(clothFrom.shorts), moves)];
  const shown = shownIn(moved(drawn.points, hungAt, moves));
  const bare = moved(skin, () => STILL, moves);
  const arms = armsInCloth(bare, { shirtAt, shortsAt });
  const pressed = pressedIn(bare).reduce((sum, [isIn, own], index) => sum + (isIn && !atRest.has(index) ? own : 0), 0);
  return { body: pressed * 1e4, arms: arms * 1e4, skin: shown.skin.most * 1e4, shorts: shown.shorts.most * 1e4, tail: tailOut(shirtAt, shortsAt, down), hem: raggedness(shirtAt, hemLoop) * 100, sleeve: sleeveInSide(shirtAt), seen: shown };
}

const seenMoments = [];
if (asked("crouch") !== undefined) {
  const { poseRiding } = riding;
  const stance = { pose: poseRiding({ kick: 0, speed: 1.2, sideways: 1, crouch: Number(asked("crouch")), lean: 0, seconds: 0 }, 0.46), swing: [], turn: new Quaternion() };
  body.take(stance.pose, stance.swing);
  const { body: own, arms } = measure(stance);
  process.stdout.write(`crouched ${asked("crouch")} m on the board: body in itself ${own.toFixed(0)} cm2, arm in clothes ${arms.toFixed(1)} cm2\n`);
  process.exit(own > LIMITS.body.most ? 1 : 0);
}
for (const [run, { from, ledge = false, does }] of RUNS.entries()) {
  const solids = ledge ? [{ kind: "slab", from: { x: -60, y: DROP, z: 0 }, to: { x: LEDGE_TO, y: DROP, z: 0 }, width: 20 }] : [];
  const walker = await createCampusBody({ terrain: { area, heightAt: () => 0 }, solids, waterLevel: -100 });
  const move = createMovement((x, z, y) => walker.surfaceUnder({ x, y, z }), "recorded");
  let [spot, heading, tick, before, earlier, last] = [walker.place(from), EAST, 0, undefined, undefined, undefined];
  for (const [wanted, seconds, { turns = 0, hops = false, ...keys }] of does) {
    for (let own = 0; own < seconds / TICK; own++, tick++) {
      heading += turns * TICK;
      const pressed = { forward: 0, right: 0, isRunning: false, ...keys, heading, isJumping: hops && own === 0, seconds: TICK };
      spot = walker.step(pressed);
      const motion = { ...walker.movement(), ...walker.footing() };
      const stance = move({ motion, spot, heading, seconds: TICK });
      body.take(stance.pose, stance.swing);
      const now = Float32Array.from(away);
      const changes = earlier === undefined ? [] : Array.from({ length: clothFrom.shorts + allShorts.length }, (_, point) => Math.hypot(...[0, 1, 2].map((axis) => now[point * 4 + axis] - 2 * before[point * 4 + axis] + earlier[point * 4 + axis]))).toSorted((one, other) => other - one);
      [earlier, before] = [before, now];
      const name = motion.way === "board" && ON_FOOT.has(wanted) ? "brake on the board" : wanted;
      const landed = motion.landedAt > 1;
      const label = own * TICK < CHANGES_FOR && last !== undefined && last !== wanted ? `${last} > ${wanted}` : name;
      const looked = tick % LOOKED_AT_EVERY === 0 || landed;
      seenMoments.push({ run, name: label, at: tick * TICK, way: motion.way, jump: (changes[SPARED] ?? 0) * 100, ...(looked ? { ...measure(stance), stance } : {}) });
    }
    last = wanted;
  }
}

const rows = [...Map.groupBy(seenMoments, ({ name }) => name)].map(([name, moments]) => ({ name, worst: Object.fromEntries(Object.keys(LIMITS).map((what) => [what, moments.reduce((most, moment) => ((moment[what] ?? -1) > (most[what] ?? -1) ? moment : most))])) }));
const say = (text) => process.stdout.write(`${text}\n`);
const cell = (text) => text.padStart(17);
say(`${"".padEnd(34)}${Object.values(LIMITS).map(({ name }) => cell(name)).join("")}`);
say(`${"at most".padEnd(34)}${Object.values(LIMITS).map(({ most, unit }) => cell(`${most} ${unit}`)).join("")}`);
let failed = 0;
for (const { name, worst } of rows) {
  say(`${name.padEnd(34)}${Object.entries(LIMITS).map(([what, { most, digits }]) => { const value = worst[what][what] ?? 0; const isOver = value > most; failed += isOver ? 1 : 0; return cell(`${value.toFixed(digits)}${isOver ? " X" : "  "}`); }).join("")}`);
}
const whole = rows.length * Object.keys(LIMITS).length;
say(`${whole - failed} of ${whole} passed`);
for (const [what, { name }] of Object.entries(LIMITS)) {
  const worst = seenMoments.reduce((most, moment) => ((moment[what] ?? -1) > (most[what] ?? -1) ? moment : most));
  const seen = worst.seen?.[what];
  say(`worst ${name}: run ${worst.run + 1} at ${worst.at.toFixed(2)} s, ${worst.name}${seen?.spot === undefined ? "" : `, at ${seen.spot.toArray().map((value) => value.toFixed(2)).join(" ")} of the resting body, seen from ${Math.round((seen.at.around * 180) / Math.PI)} degrees`}`);
}
const COLORS = { skin: [214, 160, 120], shorts: [225, 165, 30], shirt: [70, 72, 80] };
function paint(name, { stance }, at) {
  body.take(stance.pose, stance.swing);
  body.mesh.updateMatrixWorld(true);
  const shape = { places: moved(drawn.points, hungAt, matrices()), faces: drawn.faces, coveredBy, covers: drawn.covers, behind: drawn.points.behind };
  const colorOf = (face) => { const kind = Math.abs(drawn.points.kind[drawn.faces[face * 3]]); return kind === 0 ? COLORS.skin : Math.abs(kind - 0.85) < 0.01 ? COLORS.shorts : COLORS.shirt; };
  paintMoment(`${pictures}/${name}.png`, { shape, view: viewFrom(at), colorOf });
}
if (pictures !== undefined) for (const { name, worst } of rows) for (const what of ["skin", "shorts"]) if (worst[what][what] > LIMITS[what].most) paint(`${what} ${name.replaceAll(/[ >]+/g, "-")}`.replace(" ", "_"), worst[what], worst[what].seen[what].at);
if (kept !== undefined) writeFileSync(kept, JSON.stringify(seenMoments.map(({ stance: _, ...rest }) => rest)));
say(failed > 0 ? "NOT PASSED" : "PASSED");
process.exitCode = failed > 0 ? 1 : 0;
