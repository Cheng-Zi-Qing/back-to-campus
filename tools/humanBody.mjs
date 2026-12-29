import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Matrix4, Quaternion, Vector3 } from "three";

const [source, folder, wholeSkin] = process.argv.slice(2);
if (folder === undefined) throw new Error("usage: node tools/humanBody.mjs <dressed.json from tools/humanBody.py> <folder for man.json and joints.json> [file for the whole skin and the clothes without stripes, for walking]");
const BONES = ["hips", "spine", "chest", "neck", "head", "leftArm", "leftForearm", "leftHand", "rightArm", "rightForearm", "rightHand", "leftThigh", "leftShin", "leftFoot", "rightThigh", "rightShin", "rightFoot", "leftToe", "rightToe"];
const TALL = 1.78;
const SOLE = 0.022;
const SHOE_BEHIND_HEEL = 0.008;
const TRUNK = { pelvis: "hips", spine_01: "hips", spine_02: "spine", spine_03: "chest", clavicle: "chest", neck_01: "neck", head: "head" };
const LIMBS = { upperarm: "Arm", lowerarm: "Forearm", hand: "Hand", index: "Hand", middle: "Hand", ring: "Hand", pinky: "Hand", thumb: "Hand", thigh: "Thigh", calf: "Shin", foot: "Foot", ball: "Toe" };
const AT_THE_HIPS = { thighsMost: 0.9, middle: 0.07, front: -0.09, back: 0.06, seatLower: 0.12, shirtFrom: 1.12, shirtWhole: 0.99, shortsFrom: 0.74, shortsWhole: 0.83, aside: 0.3 };
const WITH_THE_THIGHS = { from: 1.06, whole: 0.88 };
const SHIRT_HEM = { front: { from: 1.02, whole: 0.85 }, side: { from: 1.03, whole: 0.87 }, beside: 0.13, whollyBeside: 0.18 };
const SHORTS_COVERED_ABOVE = 0.96;
const HIDDEN = { chestBelow: 1.44, thighsAbove: 0.76, ankleBelow: 0.2, besideNeck: 0.115 };
const THIGHS_PRESSED = { from: 0.6, whole: 0.72, still: 0.86, to: 0.93, most: 0.5, softly: 0.05 };
const SKULL_ROWS = [1.778, 1.768, 1.75, 1.728, 1.705, 1.684, 1.667, 1.648, 1.628, 1.608, 1.59, 1.574, 1.558, 1.548, 1.542];
const OLD_BRIDGE = 1.669;
const ROUNDS_TO = 1e4;
const SHARES_OF = 255;
const SMALLEST = 0.004;

const { bones, pieces, dyes: DYES } = JSON.parse(readFileSync(source, "utf8"));
const heights = pieces.skin.places.map(([, , z]) => z);
const [low, high] = [Math.min(...heights), Math.max(...heights)];
const scale = TALL / (high - low);
const middle = bones.thigh_l[1];
const ours = ([x, y, z]) => new Vector3(-x * scale, (z - low) * scale + SOLE, (y - middle) * scale);
const joint = Object.fromEntries(Object.entries(bones).map(([name, place]) => [name, ours(place)]));
const eased = (value, from, to) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

const pressed = (place) => {
  const inside = joint.thigh_r.x - Math.abs(place.x);
  if (inside <= 0) return place;
  const { from, whole, still, to, most, softly } = THIGHS_PRESSED;
  const share = most * eased(place.y, from, whole) * (1 - eased(place.y, still, to)) * eased(inside, 0, softly);
  return place.clone().setX(Math.sign(place.x || 1) * (Math.abs(place.x) + inside * share));
};
const placesOf = (name, places) => places.map(ours).map((place) => (name === "skin" ? pressed(place) : place));

const long = (from, to) => joint[from].distanceTo(joint[to]);
const ankle = joint.foot_r.y;
const knee = ankle + long("calf_r", "foot_r");
const hips = knee + long("thigh_r", "calf_r");
const elbow = joint.upperarm_r.y - long("upperarm_r", "lowerarm_r");
const footWay = joint.ball_r.clone().sub(joint.foot_r).setY(0);
const yaw = Math.atan2(footWay.x, -footWay.z);
const inFoot = pieces.skin.places.map(ours).filter(({ x, y }) => x > 0 && y < ankle + 0.01).map((place) => place.sub(joint.foot_r).applyAxisAngle(new Vector3(0, 1, 0), yaw));
const spread = (values) => ({ from: Math.min(...values), to: Math.max(...values) });
const [footLong, footWide] = [spread(inFoot.map(({ z }) => z)), spread(inFoot.map(({ x }) => x))];

const down = (from, to) => joint[to].clone().sub(joint[from]).normalize();
const basis = (across, up) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across, up, across.clone().cross(up).normalize()));
const AHEAD = new Vector3(0, 0, -1);
const leg = (way) => {
  const ahead = AHEAD.clone().addScaledVector(way, -AHEAD.dot(way)).normalize();
  return basis(way.clone().cross(ahead).normalize(), way.clone().negate());
};
const binds = {};
const bind = (bone, place, turn = new Quaternion()) => { binds[bone] = [...place.toArray(), ...turn.toArray()].map((value) => Number(value.toFixed(6))); };
const trunk = { hips: joint.thigh_r.clone().setX(0), spine: joint.spine_02, chest: joint.spine_03, neck: joint.neck_01, head: joint.head };
for (const [bone, place] of Object.entries(trunk)) bind(bone, place);
for (const [short, side] of [["l", "left"], ["r", "right"]]) {
  const [upper, fore, palm] = [["upperarm", "lowerarm"], ["lowerarm", "hand"], ["hand", "middle_01"]].map(([from, to]) => down(`${from}_${short}`, `${to}_${short}`));
  const arm = basis(upper.clone().cross(fore).normalize(), upper.clone().negate());
  const forearm = new Quaternion().setFromUnitVectors(upper, fore).multiply(arm);
  bind(`${side}Arm`, joint[`upperarm_${short}`], arm);
  bind(`${side}Forearm`, joint[`lowerarm_${short}`], forearm);
  bind(`${side}Hand`, joint[`hand_${short}`], new Quaternion().setFromUnitVectors(fore, palm).multiply(forearm));
  bind(`${side}Thigh`, joint[`thigh_${short}`], leg(down(`thigh_${short}`, `calf_${short}`)));
  bind(`${side}Shin`, joint[`calf_${short}`], leg(down(`calf_${short}`, `foot_${short}`)));
  const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), side === "right" ? -yaw : yaw);
  bind(`${side}Foot`, joint[`foot_${short}`], turn);
  bind(`${side}Toe`, joint[`ball_${short}`], turn);
}

const swaysAsOne = (name, { x, y }) => {
  if (Math.abs(x) > AT_THE_HIPS.aside) return 0;
  if (name === "shirt") return 1 - eased(y, AT_THE_HIPS.shirtWhole, AT_THE_HIPS.shirtFrom);
  return name === "shorts" ? eased(y, AT_THE_HIPS.shortsFrom, AT_THE_HIPS.shortsWhole) : 0;
};
const atTheHips = ({ x, y, z }, name) => {
  const { front, side } = name === "shirt" ? SHIRT_HEM : { front: WITH_THE_THIGHS, side: WITH_THE_THIGHS };
  const beside = eased(Math.abs(x), SHIRT_HEM.beside, SHIRT_HEM.whollyBeside);
  const [from, whole] = [front.from + (side.from - front.from) * beside, front.whole + (side.whole - front.whole) * beside];
  const behind = eased(z, AT_THE_HIPS.front, AT_THE_HIPS.back);
  const lower = AT_THE_HIPS.seatLower * behind;
  const thighs = AT_THE_HIPS.thighsMost * (1 - eased(y, whole - lower, from - lower));
  const right = eased(x, -AT_THE_HIPS.middle, AT_THE_HIPS.middle);
  return [["hips", 1 - thighs], ["leftThigh", thighs * (1 - right)], ["rightThigh", thighs * right]];
};

function sharesOf(weights, place, name) {
  const shares = new Map();
  const give = (bone, share) => shares.set(bone, (shares.get(bone) ?? 0) + share);
  const whole = weights.reduce((sum, [, share]) => sum + share, 0);
  const together = swaysAsOne(name, place);
  for (const [group, share] of weights) {
    const kind = group.replace(/_[lr]$/, "").replace(/^(index|middle|ring|pinky|thumb)_\d+$/, "$1");
    give(TRUNK[kind] ?? `${group.endsWith("_l") ? "left" : "right"}${LIMBS[kind]}`, (share / whole) * (1 - together));
  }
  for (const [bone, share] of atTheHips(place, name)) give(bone, share * together);
  const four = [...shares].filter(([, share]) => share > SMALLEST).toSorted(([, one], [, other]) => other - one).slice(0, 4);
  const sum = four.reduce((total, [, share]) => total + share, 0);
  return four.flatMap(([bone, share]) => [BONES.indexOf(bone), Math.round((share / sum) * SHARES_OF)]);
}

const isHiddenSkin = (corners, places, held) => {
  const most = corners.map((corner) => BONES[held[corner][0]]);
  const y = corners.map((corner) => places[corner].y);
  if (most.every((bone) => ["hips", "spine", "chest"].includes(bone))) return corners.every((corner) => places[corner].y < HIDDEN.chestBelow || Math.abs(places[corner].x) > HIDDEN.besideNeck);
  return Math.min(...y) < HIDDEN.ankleBelow || (most.some((bone) => bone.endsWith("Thigh")) && Math.max(...y) > HIDDEN.thighsAbove);
};
function packed(name, { places, weights, faces, dyes }) {
  const at = placesOf(name, places);
  const centre = at.reduce((sum, place) => sum.add(place), new Vector3()).divideScalar(at.length);
  const facesOut = faces.reduce((sum, [a, b, c]) => sum + at[b].clone().sub(at[a]).cross(at[c].clone().sub(at[a])).dot(at[a].clone().sub(centre).setY(0)), 0) > 0;
  const held = weights.map((own, index) => sharesOf(own, at[index], name));
  const triangles = faces.flatMap((corners, face) => corners.slice(2).map((corner, index) => ({ corners: facesOut ? [corners[0], corners[index + 1], corner] : [corners[0], corner, corners[index + 1]], dye: DYES[dyes[face]] }))).filter(({ corners }) => (name === "skin" ? !isHiddenSkin(corners, at, held) : name !== "shorts" || corners.some((corner) => at[corner].y < SHORTS_COVERED_ABOVE)));
  const used = [...new Set(triangles.flatMap(({ corners }) => corners))];
  const slot = new Map(used.map((corner, index) => [corner, index]));
  return { places: used.flatMap((corner) => at[corner].toArray().map((value) => Math.round(value * ROUNDS_TO))), held: used.map((corner) => held[corner]), faces: Object.fromEntries(DYES.map((dye) => [dye, triangles.filter((one) => one.dye === dye).flatMap(({ corners }) => corners.map((corner) => slot.get(corner)))]).filter(([, own]) => own.length > 0)) };
}

const face = pieces.skin.places.map(ours).filter(({ y }) => y > joint.neck_01.y);
const BRIDGE_ABOVE_HEAD_JOINT = [0.03, 0.065];
const profile = Array.from({ length: 9 }, (_, step) => joint.head.y + BRIDGE_ABOVE_HEAD_JOINT[0] + step * 0.004).filter((y) => y < joint.head.y + BRIDGE_ABOVE_HEAD_JOINT[1])
  .map((y) => face.filter((one) => Math.abs(one.x) < 0.006 && Math.abs(one.y - y) < 0.004)).filter((near) => near.length > 0).map((near) => near.reduce((front, one) => (one.z < front.z ? one : front)));
const bridge = profile.reduce((deepest, one) => (one.z > deepest.z ? one : deepest));
const up = bridge.y - OLD_BRIDGE;
const topWide = Math.max(...face.filter(({ y }) => Math.abs(y - up - 1.705) < 0.012).map(({ x }) => x));
const top = TALL + SOLE - up;
const DOME_FROM = 1.705;
const CHIN_AHEAD_OF_NECK = 0.03;
const frontAt = (y) => Math.min(...face.filter((one) => Math.abs(one.x) < 0.015 && Math.abs(one.y - y) < 0.006).map(({ z }) => z));
const underFace = Array.from({ length: 40 }, (_, step) => bridge.y - 0.05 - step * 0.002);
const chin = underFace.find((y) => frontAt(y) > frontAt(bridge.y - 0.09) + CHIN_AHEAD_OF_NECK);
const measured = SKULL_ROWS.filter((row) => row + up < TALL + SOLE - 0.001 && row + up > chin).map((row) => {
  const near = face.filter(({ y }) => Math.abs(y - up - row) < 0.009);
  const front = near.filter(({ x }) => Math.abs(x) < (row > 1.66 ? 0.02 : 0.05) && (row > 1.66 || Math.abs(x) > 0.03));
  return [row, Math.min(...front.map(({ z }) => z)), Math.max(...near.map(({ z }) => z)), Math.min(topWide, Math.max(...near.map(({ x }) => x)))];
});
const dome = measured.find(([row]) => row === DOME_FROM);
const levels = [...[0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.82, 0.91, 0.97].map((share) => {
  const [round, half] = [Math.sqrt(1 - (1 - share) ** 2), (dome[2] - dome[1]) / 2];
  return [top - (top - DOME_FROM) * share, (dome[1] + dome[2]) / 2 - half * round, (dome[1] + dome[2]) / 2 + half * round, dome[3] * round];
}), ...measured.filter(([row]) => row <= DOME_FROM)].map((row) => row.map((value) => Number(value.toFixed(4))));

const round = (value) => Number(value.toFixed(5));
writeFileSync(path.join(folder, "joints.json"), `${JSON.stringify({
  joint: { hips, spine: joint.spine_02.y, chest: joint.spine_03.y, neck: joint.neck_01.y, head: joint.head.y, shoulder: joint.upperarm_r.y, elbow, wrist: elbow - long("lowerarm_r", "hand_r"), knee, ankle },
  behind: { spine: joint.spine_02.z, chest: joint.spine_03.z, neck: joint.neck_01.z, head: joint.head.z, shoulder: joint.upperarm_r.z },
  aside: { shoulder: joint.upperarm_r.x, hip: joint.thigh_r.x },
  foot: { heel: footLong.to + SHOE_BEHIND_HEEL, ball: footWay.length(), from: footLong.from, to: footLong.to, narrow: footWide.from, wide: footWide.to },
  skull: { up, levels }, binds,
}, (_, value) => (typeof value === "number" ? round(value) : value), 1)}\n`);
writeFileSync(path.join(folder, "man.json"), `${JSON.stringify({ made: { with: "MakeHuman base mesh and targets through MPFB 2.0.18", license: "CC0" }, rounding: ROUNDS_TO, sharesOf: SHARES_OF, pieces: Object.fromEntries(Object.entries(pieces).map(([name, piece]) => [name, packed(name, piece)])) })}\n`);
process.stdout.write(`hips ${hips.toFixed(3)} (in the body ${joint.thigh_r.y.toFixed(3)}), knee ${knee.toFixed(3)}, ankle ${ankle.toFixed(3)}, upper arm ${(joint.upperarm_r.y - elbow).toFixed(3)}, forearm ${long("lowerarm_r", "hand_r").toFixed(3)}; foot ${(footLong.to - footLong.from).toFixed(3)} long, ${(footWide.to - footWide.from).toFixed(3)} wide, turned out ${(yaw * 57.3).toFixed(0)}; bridge of the nose ${bridge.y.toFixed(3)}, ${bridge.z.toFixed(3)}\n`);
if (wholeSkin !== undefined) {
  const moving = (name, { places, weights, faces, cut = [], groups = {} }) => { const at = placesOf(name, places); return { places: at.map((place) => place.toArray()), held: weights.map((own, index) => sharesOf(own, at[index], name)), faces, cut: cut.map((place) => ours(place).toArray()), groups }; };
  writeFileSync(wholeSkin, JSON.stringify(Object.fromEntries(["skin", "shorts", "shirt"].map((name) => [name, moving(name, pieces[name])]))));
}
