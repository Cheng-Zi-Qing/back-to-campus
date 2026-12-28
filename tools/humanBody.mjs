import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Matrix4, Quaternion, Vector3 } from "three";
import { startLoader } from "./craftedParts.mjs";

const [source, target] = process.argv.slice(2);
if (source === undefined || target === undefined) {
  process.stderr.write("Usage: node tools/humanBody.mjs <body.json from tools/humanBody.py> <figure body.json>\n");
  process.exit(1);
}
const loader = await startLoader();
const { ASIDE, BONES, JOINT, TALL } = await loader.ssrLoadModule("/src/figure/skeleton.ts");
const { CUT_WITH_ARMS_OUT } = await loader.ssrLoadModule("/src/figure/sleeve.ts");
await loader.close();

const FORWARD = 0.012;
const PALM_TURNS_BACK = 0.25;
const HAND_ALIGNS = 0.75;
const CURLS = { index: [0.12, 0.3, 0.2], middle: [0.2, 0.36, 0.24], ring: [0.27, 0.42, 0.28], pinky: [0.32, 0.46, 0.3], thumb: [0, 0.12, 0.15] };
const ROUNDS_TO = 1e4;
const SHARES_OF = 255;
const SMALLEST = 0.004;
const { bones, places, weights, faces } = JSON.parse(readFileSync(source, "utf8"));
const heights = places.map(([, , z]) => z);
const [low, high] = [Math.min(...heights), Math.max(...heights)];
const scale = TALL / (high - low);
const ours = ([x, y, z]) => new Vector3(-x * scale, (z - low) * scale, y * scale + FORWARD);
const joint = Object.fromEntries(Object.entries(bones).map(([name, place]) => [name, ours(place)]));

const towards = (from, to) => to.clone().sub(from).normalize();
const turnAbout = (at, turn) => new Matrix4().makeTranslation(at).multiply(new Matrix4().makeRotationFromQuaternion(turn)).multiply(new Matrix4().makeTranslation(at.clone().negate()));
const moving = (from, to) => new Matrix4().makeTranslation(to.clone().sub(from));
function stretchAlong(at, way, share) {
  const { x, y, z } = way;
  const k = share - 1;
  const stretch = new Matrix4().set(1 + k * x * x, k * x * y, k * x * z, 0, k * x * y, 1 + k * y * y, k * y * z, 0, k * x * z, k * y * z, 1 + k * z * z, 0, 0, 0, 0, 1);
  return new Matrix4().makeTranslation(at).multiply(stretch).multiply(new Matrix4().makeTranslation(at.clone().negate()));
}
function laid([from, to], [start, end], before = new Matrix4()) {
  const [a, b] = [from.clone().applyMatrix4(before), to.clone().applyMatrix4(before)];
  const way = towards(start, end);
  const turned = turnAbout(a, new Quaternion().setFromUnitVectors(towards(a, b), way)).multiply(before);
  return stretchAlong(start, way, start.distanceTo(end) / a.distanceTo(b)).multiply(moving(a, start)).multiply(turned);
}

function armOf(short, sign) {
  const down = new Vector3(sign * Math.sin(CUT_WITH_ARMS_OUT), -Math.cos(CUT_WITH_ARMS_OUT), 0);
  const shoulder = new Vector3(sign * ASIDE.shoulder, JOINT.shoulder, 0);
  const elbow = shoulder.clone().addScaledVector(down, JOINT.shoulder - JOINT.elbow);
  const wrist = shoulder.clone().addScaledVector(down, JOINT.shoulder - JOINT.wrist);
  const [ownElbow, ownWrist] = [joint[`lowerarm_${short}`], joint[`hand_${short}`]];
  const upper = laid([shoulder, ownElbow], [shoulder, elbow]);
  const fore = laid([ownElbow, ownWrist], [elbow, wrist], upper);
  const at = (name, by) => joint[`${name}_${short}`].clone().applyMatrix4(by);
  const bentWrist = ownWrist.clone().applyMatrix4(upper);
  const untwisted = turnAbout(wrist, new Quaternion().setFromUnitVectors(towards(elbow, bentWrist), down)).multiply(moving(bentWrist, wrist)).multiply(upper);
  const knuckles = towards(at("index_01", untwisted), at("pinky_01", untwisted));
  const flexes = towards(at("middle_02", untwisted), at("middle_03", untwisted)).sub(towards(at("middle_01", untwisted), at("middle_02", untwisted)));
  const across = new Vector3().crossVectors(knuckles, towards(wrist, at("middle_01", untwisted))).normalize();
  const palm = across.multiplyScalar(Math.sign(across.dot(flexes)));
  palm.addScaledVector(down, -palm.dot(down)).normalize();
  const wanted = new Vector3(-sign * Math.cos(CUT_WITH_ARMS_OUT), -Math.sin(CUT_WITH_ARMS_OUT), Math.tan(PALM_TURNS_BACK)).normalize();
  const twist = Math.atan2(new Vector3().crossVectors(palm, wanted).dot(down), palm.dot(wanted));
  const twisted = (share) => turnAbout(elbow, new Quaternion().setFromAxisAngle(down, twist * share));
  const facingIn = twisted(1).multiply(untwisted);
  const level = new Quaternion().slerp(new Quaternion().setFromUnitVectors(towards(wrist, at("middle_01", facingIn)), down), HAND_ALIGNS);
  const hand = turnAbout(wrist, level).multiply(facingIn);
  const byBone = new Map([[`upperarm_${short}`, () => upper], [`hand_${short}`, () => hand]]);
  byBone.set(`lowerarm_${short}`, (place) => {
    const along = Math.min(1, Math.max(0, place.clone().applyMatrix4(fore).sub(elbow).dot(down) / elbow.distanceTo(wrist)));
    return twisted(along).multiply(fore);
  });
  for (const [finger, curls] of Object.entries(CURLS)) {
    curls.reduce((held, curl, index) => {
      const [here, ahead] = index < 2 ? [at(`${finger}_0${index + 1}`, held), at(`${finger}_0${index + 2}`, held)] : [at(`${finger}_02`, held), at(`${finger}_03`, held)];
      const hinge = new Vector3().crossVectors(towards(here, ahead), wanted).normalize();
      const bent = turnAbout(at(`${finger}_0${index + 1}`, held), new Quaternion().setFromAxisAngle(hinge, curl)).multiply(held);
      byBone.set(`${finger}_0${index + 1}_${short}`, () => bent);
      return bent;
    }, hand);
  }
  process.stdout.write(`${short}: forearm twisted by ${(twist * 57.3).toFixed(0)} degrees, upper arm ${(shoulder.distanceTo(elbow) / shoulder.distanceTo(ownElbow)).toFixed(2)} and forearm ${(elbow.distanceTo(wrist) / ownElbow.distanceTo(ownWrist)).toFixed(2)} of their length\n`);
  return byBone;
}

function legOf(short, sign) {
  const [hip, knee, ankle] = [JOINT.hips, JOINT.knee, JOINT.ankle].map((y) => new Vector3(sign * ASIDE.hip, y, 0));
  const [ownKnee, ownAnkle] = [joint[`calf_${short}`], joint[`foot_${short}`]];
  const thigh = laid([hip, ownKnee], [hip, knee]);
  const shin = laid([ownKnee, ownAnkle], [knee, ankle], thigh);
  return new Map([[`thigh_${short}`, () => thigh], [`calf_${short}`, () => shin], [`foot_${short}`, () => shin], [`ball_${short}`, () => shin]]);
}

const still = new Matrix4();
const SIDED = [["l", -1, "left"], ["r", 1, "right"]];
const moves = new Map(SIDED.flatMap(([short, sign]) => [...armOf(short, sign), ...legOf(short, sign)]));
const LIMBS = { upperarm: "Arm", lowerarm: "Forearm", hand: "Hand", index: "Hand", middle: "Hand", ring: "Hand", pinky: "Hand", thumb: "Hand", thigh: "Thigh", calf: "Shin", foot: "Foot", ball: "Toe" };
const eased = (value, from, to) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};
function trunkShares(y) {
  const [spine, chest] = [eased(y, JOINT.spine - 0.055, JOINT.spine + 0.055), eased(y, JOINT.chest - 0.055, JOINT.chest + 0.055)];
  return [["hips", 1 - spine], ["spine", spine * (1 - chest)], ["chest", spine * chest]];
}
function ownBones(name, share, y) {
  const [kind, side] = [name.split("_")[0], name.endsWith("_l") ? "left" : "right"];
  if (LIMBS[kind] !== undefined) return [[`${side}${LIMBS[kind]}`, share]];
  if (kind === "neck" || kind === "head") return [[kind, share]];
  return trunkShares(y).map(([bone, part]) => [bone, part * share]);
}

const laidOut = places.map((place, index) => {
  const from = ours(place);
  const held = weights[index];
  const whole = held.reduce((sum, [, share]) => sum + share, 0);
  const at = held.reduce((sum, [name, share]) => sum.addScaledVector(from.clone().applyMatrix4((moves.get(name) ?? (() => still))(from)), share / whole), new Vector3());
  const shares = new Map();
  for (const [name, share] of held) for (const [bone, part] of ownBones(name, share / whole, from.y)) shares.set(bone, (shares.get(bone) ?? 0) + part);
  const four = [...shares].filter(([, share]) => share > SMALLEST).toSorted(([, one], [, other]) => other - one).slice(0, 4);
  const sum = four.reduce((total, [, share]) => total + share, 0);
  return { at, four: four.map(([bone, share]) => [BONES.indexOf(bone), Math.round((share / sum) * SHARES_OF)]) };
});
const triangles = faces.flatMap((corners) => corners.slice(2).flatMap((corner, index) => [corners[0], corners[index + 1], corner]));
mkdirSync(path.dirname(target), { recursive: true });
writeFileSync(target, `${JSON.stringify({
  made: { with: "MakeHuman base mesh and targets through MPFB 2.0.18", license: "CC0" },
  rounding: ROUNDS_TO, sharesOf: SHARES_OF,
  places: laidOut.flatMap(({ at }) => at.toArray().map((value) => Math.round(value * ROUNDS_TO))),
  held: laidOut.map(({ four }) => four.flat()),
  faces: triangles,
})}\n`);
process.stdout.write(`${places.length} points, ${triangles.length / 3} triangles\n`);
